import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Modal, Animated,
  ScrollView, Dimensions, PanResponder,
} from 'react-native';
import { X, Sparkles, Sun, Droplets, Heart, Eye, Smile, Cherry, Star, Check, Wand2, Palette, Sticker, Crown, Gem, Flower2, Zap } from 'lucide-react-native';
import { LinearGradient } from 'react-native-linear-gradient';
import Colors from '../constants/colors';
import { ActiveSticker } from '../components/BeautyStickerOverlay';
import { ARFilter, AR_FILTERS } from '../components/FaceARFilterOverlay';
import { DEEPAR_EFFECTS, DeepARCategory } from '../constants/deepar';

const { width, height } = Dimensions.get('window');

interface BeautyFilter {
  id: string;
  name: string;
  icon: React.ReactNode;
  category: 'skin' | 'makeup' | 'retouch';
  value: number;
  maxValue: number;
  color: string;
  isFree: boolean;
  description: string;
}

interface PresetFilter {
  id: string;
  name: string;
  preview: string;
  isFree: boolean;
  settings: Record<string, number>;
  gradientColors: readonly [string, string];
}

interface StickerItem {
  id: string;
  emoji: string;
  name: string;
  category: 'cute' | 'glamour' | 'funny' | 'nature' | 'effects' | 'frames';
  position: ActiveSticker['position'];
  scale: number;
  animated: boolean;
  animationType?: ActiveSticker['animationType'];
  isFree: boolean;
}

const SKIN_FILTERS: BeautyFilter[] = [
  { id: 'whitening', name: 'Whitening', icon: <Sun size={20} color="#FFF" />, category: 'skin', value: 0, maxValue: 100, color: '#FFE4C4', isFree: true, description: 'Brighten & whiten skin tone' },
  { id: 'smoothing', name: 'HD Smooth', icon: <Droplets size={20} color="#FFF" />, category: 'skin', value: 0, maxValue: 100, color: '#FFB6C1', isFree: true, description: 'HD skin smoothing & texture refinement' },
  { id: 'rosy', name: 'Rosy Glow', icon: <Heart size={20} color="#FFF" />, category: 'skin', value: 0, maxValue: 100, color: '#FF6B8A', isFree: true, description: 'Natural warm rosy glow' },
  { id: 'brightEyes', name: 'Bright Eyes', icon: <Eye size={20} color="#FFF" />, category: 'skin', value: 0, maxValue: 100, color: '#87CEEB', isFree: true, description: 'Brighten & enlarge eye area' },
  { id: 'slimFace', name: 'V-Shape Face', icon: <Smile size={20} color="#FFF" />, category: 'skin', value: 0, maxValue: 100, color: '#DDA0DD', isFree: true, description: 'V-shape face slimming effect' },
  { id: 'sharpen', name: 'HD Sharpen', icon: <Zap size={20} color="#FFF" />, category: 'skin', value: 0, maxValue: 100, color: '#5AC8FA', isFree: true, description: 'HD detail sharpening for clarity' },
  { id: 'skinTone', name: 'Even Tone', icon: <Palette size={20} color="#FFF" />, category: 'skin', value: 0, maxValue: 100, color: '#FFDAB9', isFree: true, description: 'Even out skin tone & reduce redness' },
];

const MAKEUP_FILTERS: BeautyFilter[] = [
  { id: 'lipstick', name: 'Lip Gloss', icon: <Cherry size={20} color="#FFF" />, category: 'makeup', value: 0, maxValue: 100, color: '#FF2D55', isFree: true, description: 'Natural glossy lip enhancement' },
  { id: 'blush', name: 'Blush', icon: <Heart size={20} color="#FFF" />, category: 'makeup', value: 0, maxValue: 100, color: '#FF69B4', isFree: true, description: 'Soft peach cheek blush' },
  { id: 'eyeliner', name: 'Eyeliner', icon: <Eye size={20} color="#FFF" />, category: 'makeup', value: 0, maxValue: 100, color: '#2C2C2C', isFree: true, description: 'Precise winged eyeliner' },
  { id: 'eyeshadow', name: 'Eyeshadow', icon: <Sparkles size={20} color="#FFF" />, category: 'makeup', value: 0, maxValue: 100, color: '#9B59B6', isFree: true, description: 'Shimmer eyeshadow palette' },
  { id: 'contour', name: 'Contour', icon: <Star size={20} color="#FFF" />, category: 'makeup', value: 0, maxValue: 100, color: '#D2691E', isFree: true, description: 'Sculpted face contouring' },
  { id: 'highlight', name: 'Highlighter', icon: <Gem size={20} color="#FFF" />, category: 'makeup', value: 0, maxValue: 100, color: '#FFD700', isFree: true, description: 'Dewy glow highlighter effect' },
  { id: 'lashes', name: 'Lashes', icon: <Flower2 size={20} color="#FFF" />, category: 'makeup', value: 0, maxValue: 100, color: '#1C1C1E', isFree: true, description: 'Volume false lash enhancement' },
  { id: 'brows', name: 'Brow Fill', icon: <Wand2 size={20} color="#FFF" />, category: 'makeup', value: 0, maxValue: 100, color: '#8B4513', isFree: true, description: 'Natural filled brow effect' },
];

const RETOUCH_FILTERS: BeautyFilter[] = [
  { id: 'thinNose', name: 'Nose Slim', icon: <Wand2 size={20} color="#FFF" />, category: 'retouch', value: 0, maxValue: 100, color: '#E8A0BF', isFree: true, description: 'Subtle nose slimming' },
  { id: 'bigEyes', name: 'Big Eyes', icon: <Eye size={20} color="#FFF" />, category: 'retouch', value: 0, maxValue: 100, color: '#7EC8E3', isFree: true, description: 'Natural eye enlargement' },
  { id: 'jawline', name: 'Jawline', icon: <Smile size={20} color="#FFF" />, category: 'retouch', value: 0, maxValue: 100, color: '#C3ACD0', isFree: true, description: 'Define jawline contour' },
  { id: 'forehead', name: 'Forehead', icon: <Crown size={20} color="#FFF" />, category: 'retouch', value: 0, maxValue: 100, color: '#B5C99A', isFree: true, description: 'Adjust forehead proportion' },
  { id: 'smile', name: 'Smile Lift', icon: <Heart size={20} color="#FFF" />, category: 'retouch', value: 0, maxValue: 100, color: '#FFB4B4', isFree: true, description: 'Subtle smile corner lift' },
  { id: 'teethWhite', name: 'Teeth White', icon: <Sparkles size={20} color="#FFF" />, category: 'retouch', value: 0, maxValue: 100, color: '#F5F5DC', isFree: true, description: 'Natural teeth whitening' },
];

const PRESET_FILTERS: PresetFilter[] = [
  {
    id: 'natural_glow',
    name: 'Natural Glow',
    preview: '✨',
    isFree: true,
    settings: { whitening: 30, smoothing: 40, rosy: 20, lipstick: 15, blush: 20 },
    gradientColors: ['#FFE4C4', '#FFB6C1'] as const,
  },
  {
    id: 'porcelain',
    name: 'Porcelain',
    preview: '🤍',
    isFree: true,
    settings: { whitening: 70, smoothing: 60, brightEyes: 40, slimFace: 15, highlight: 30 },
    gradientColors: ['#FFF5EE', '#FFE4E1'] as const,
  },
  {
    id: 'korean_beauty',
    name: 'K-Beauty',
    preview: '🌸',
    isFree: true,
    settings: { whitening: 55, smoothing: 50, rosy: 35, lipstick: 40, blush: 30, brightEyes: 30, skinTone: 25 },
    gradientColors: ['#FFB6C1', '#FF69B4'] as const,
  },
  {
    id: 'soft_focus',
    name: 'Soft Focus',
    preview: '🌙',
    isFree: true,
    settings: { smoothing: 65, whitening: 25, brightEyes: 30, rosy: 15, highlight: 20 },
    gradientColors: ['#E6E6FA', '#D8BFD8'] as const,
  },
  {
    id: 'glam',
    name: 'Glam Queen',
    preview: '👑',
    isFree: true,
    settings: { whitening: 40, smoothing: 55, lipstick: 60, eyeliner: 50, eyeshadow: 45, contour: 40, blush: 35, highlight: 50, lashes: 60 },
    gradientColors: ['#FF2D55', '#FF6B8A'] as const,
  },
  {
    id: 'fresh_face',
    name: 'Fresh Face',
    preview: '🍃',
    isFree: true,
    settings: { smoothing: 35, whitening: 20, rosy: 25, brightEyes: 20, skinTone: 15 },
    gradientColors: ['#98FB98', '#90EE90'] as const,
  },
  {
    id: 'snow_white',
    name: 'Snow White',
    preview: '❄️',
    isFree: true,
    settings: { whitening: 85, smoothing: 70, brightEyes: 50, slimFace: 20, lipstick: 30, teethWhite: 40 },
    gradientColors: ['#F0F8FF', '#E0E8F0'] as const,
  },
  {
    id: 'sunset_glow',
    name: 'Sunset Glow',
    preview: '🌅',
    isFree: true,
    settings: { whitening: 35, rosy: 50, lipstick: 45, blush: 40, eyeshadow: 25, highlight: 35 },
    gradientColors: ['#FF9500', '#FF6B8A'] as const,
  },
  {
    id: 'hd_studio',
    name: 'HD Studio',
    preview: '🎬',
    isFree: true,
    settings: { smoothing: 45, sharpen: 50, whitening: 30, skinTone: 40, contour: 35, highlight: 40, lashes: 30, brows: 25 },
    gradientColors: ['#1C1C1E', '#3A3A3C'] as const,
  },
  {
    id: 'fairy_tale',
    name: 'Fairy Tale',
    preview: '🧚',
    isFree: true,
    settings: { whitening: 60, smoothing: 55, rosy: 40, brightEyes: 45, highlight: 55, lipstick: 35, blush: 30, bigEyes: 25 },
    gradientColors: ['#E8A0BF', '#C3ACD0'] as const,
  },
  {
    id: 'golden_hour',
    name: 'Golden Hour',
    preview: '🌤️',
    isFree: true,
    settings: { whitening: 25, rosy: 55, highlight: 60, blush: 35, lipstick: 30, skinTone: 30 },
    gradientColors: ['#FFD700', '#FF9500'] as const,
  },
  {
    id: 'doll_face',
    name: 'Doll Face',
    preview: '🎀',
    isFree: true,
    settings: { smoothing: 70, whitening: 50, bigEyes: 40, slimFace: 30, lipstick: 55, blush: 45, lashes: 50, brows: 30 },
    gradientColors: ['#FFB6C1', '#FFC0CB'] as const,
  },
];

const STICKER_ITEMS: StickerItem[] = [
  { id: 'st_cat_ears', emoji: '🐱', name: 'Cat Ears', category: 'cute', position: 'top', scale: 1.2, animated: true, animationType: 'bounce', isFree: true },
  { id: 'st_dog_ears', emoji: '🐶', name: 'Puppy', category: 'cute', position: 'top', scale: 1.2, animated: true, animationType: 'bounce', isFree: true },
  { id: 'st_bunny', emoji: '🐰', name: 'Bunny', category: 'cute', position: 'top', scale: 1.2, animated: true, animationType: 'bounce', isFree: true },
  { id: 'st_bear', emoji: '🐻', name: 'Bear', category: 'cute', position: 'top', scale: 1.1, animated: true, animationType: 'pulse', isFree: true },
  { id: 'st_panda', emoji: '🐼', name: 'Panda', category: 'cute', position: 'top', scale: 1.1, animated: true, animationType: 'bounce', isFree: true },
  { id: 'st_fox', emoji: '🦊', name: 'Fox', category: 'cute', position: 'top', scale: 1.2, animated: true, animationType: 'bounce', isFree: true },
  { id: 'st_butterfly', emoji: '🦋', name: 'Butterfly', category: 'cute', position: 'forehead', scale: 1.0, animated: true, animationType: 'float', isFree: true },
  { id: 'st_flower_crown', emoji: '🌺', name: 'Flower Crown', category: 'cute', position: 'top', scale: 1.4, animated: true, animationType: 'pulse', isFree: true },

  { id: 'st_crown', emoji: '👑', name: 'Crown', category: 'glamour', position: 'top', scale: 1.3, animated: true, animationType: 'glow', isFree: true },
  { id: 'st_tiara', emoji: '💎', name: 'Diamond Tiara', category: 'glamour', position: 'top', scale: 1.2, animated: true, animationType: 'sparkle', isFree: true },
  { id: 'st_heart_eyes', emoji: '😍', name: 'Heart Eyes', category: 'glamour', position: 'eyes', scale: 1.0, animated: true, animationType: 'pulse', isFree: true },
  { id: 'st_sparkle_cheeks', emoji: '✨', name: 'Sparkle Cheeks', category: 'glamour', position: 'cheeks', scale: 1.3, animated: true, animationType: 'sparkle', isFree: true },
  { id: 'st_star_eyes', emoji: '🌟', name: 'Star Eyes', category: 'glamour', position: 'eyes', scale: 0.8, animated: true, animationType: 'rotate', isFree: true },
  { id: 'st_diamond', emoji: '💍', name: 'Diamond Ring', category: 'glamour', position: 'chin', scale: 0.8, animated: true, animationType: 'glow', isFree: true },
  { id: 'st_angel_halo', emoji: '😇', name: 'Angel Halo', category: 'glamour', position: 'top', scale: 1.3, animated: true, animationType: 'float', isFree: true },
  { id: 'st_wings', emoji: '🪽', name: 'Angel Wings', category: 'glamour', position: 'fullface', scale: 1.5, animated: true, animationType: 'pulse', isFree: true },

  { id: 'st_clown_nose', emoji: '🤡', name: 'Clown Nose', category: 'funny', position: 'nose', scale: 0.9, animated: true, animationType: 'bounce', isFree: true },
  { id: 'st_glasses', emoji: '🤓', name: 'Nerd Glasses', category: 'funny', position: 'eyes', scale: 1.1, animated: false, isFree: true },
  { id: 'st_sunglasses', emoji: '😎', name: 'Cool Shades', category: 'funny', position: 'eyes', scale: 1.1, animated: false, isFree: true },
  { id: 'st_mustache', emoji: '🥸', name: 'Mustache', category: 'funny', position: 'nose', scale: 1.0, animated: false, isFree: true },
  { id: 'st_tongue', emoji: '😝', name: 'Silly Tongue', category: 'funny', position: 'chin', scale: 0.9, animated: true, animationType: 'bounce', isFree: true },
  { id: 'st_party', emoji: '🥳', name: 'Party Face', category: 'funny', position: 'fullface', scale: 1.0, animated: true, animationType: 'pulse', isFree: true },

  { id: 'st_cherry_blossom', emoji: '🌸', name: 'Cherry Blossom', category: 'nature', position: 'forehead', scale: 1.0, animated: true, animationType: 'float', isFree: true },
  { id: 'st_sunflower', emoji: '🌻', name: 'Sunflower', category: 'nature', position: 'top', scale: 1.1, animated: true, animationType: 'pulse', isFree: true },
  { id: 'st_rainbow', emoji: '🌈', name: 'Rainbow', category: 'nature', position: 'top', scale: 1.5, animated: true, animationType: 'glow', isFree: true },
  { id: 'st_snowflake', emoji: '❄️', name: 'Snowflake', category: 'nature', position: 'forehead', scale: 0.9, animated: true, animationType: 'rotate', isFree: true },
  { id: 'st_leaf', emoji: '🍀', name: 'Lucky Clover', category: 'nature', position: 'forehead', scale: 0.9, animated: true, animationType: 'float', isFree: true },
  { id: 'st_moon', emoji: '🌙', name: 'Crescent Moon', category: 'nature', position: 'forehead', scale: 1.0, animated: true, animationType: 'glow', isFree: true },

  { id: 'st_fire', emoji: '🔥', name: 'Fire', category: 'effects', position: 'top', scale: 1.3, animated: true, animationType: 'pulse', isFree: true },
  { id: 'st_lightning', emoji: '⚡', name: 'Lightning', category: 'effects', position: 'forehead', scale: 1.0, animated: true, animationType: 'sparkle', isFree: true },
  { id: 'st_hearts', emoji: '💕', name: 'Floating Hearts', category: 'effects', position: 'cheeks', scale: 1.2, animated: true, animationType: 'float', isFree: true },
  { id: 'st_stars', emoji: '⭐', name: 'Star Burst', category: 'effects', position: 'fullface', scale: 1.0, animated: true, animationType: 'rotate', isFree: true },
  { id: 'st_music', emoji: '🎵', name: 'Music Notes', category: 'effects', position: 'top', scale: 1.1, animated: true, animationType: 'float', isFree: true },
  { id: 'st_confetti', emoji: '🎊', name: 'Confetti', category: 'effects', position: 'fullface', scale: 1.3, animated: true, animationType: 'sparkle', isFree: true },
  { id: 'st_neon_glow', emoji: '💫', name: 'Neon Glow', category: 'effects', position: 'fullface', scale: 1.2, animated: true, animationType: 'glow', isFree: true },
  { id: 'st_magic_wand', emoji: '🪄', name: 'Magic Wand', category: 'effects', position: 'forehead', scale: 1.0, animated: true, animationType: 'sparkle', isFree: true },
];

type TabType = 'presets' | 'skin' | 'makeup' | 'retouch' | 'stickers' | 'ar_filters' | 'deepar';
type StickerCategory = 'cute' | 'glamour' | 'funny' | 'nature' | 'effects';
type ARCategory = 'masks' | 'frames' | 'effects' | 'makeup_ar' | 'fantasy';

interface BeautyFilterPanelProps {
  visible: boolean;
  onClose: () => void;
  onApply: (filters: Record<string, number>) => void;
  onStickersChange?: (stickers: ActiveSticker[]) => void;
  onARFilterChange?: (filter: ARFilter | null) => void;
  onDeepAREffectChange?: (effectId: string | null) => void;
  selectedDeepAREffect?: string | null;
}

interface SliderProps {
  value: number;
  maxValue: number;
  color: string;
  onChange: (value: number) => void;
}

function CustomSlider({ value, maxValue, color, onChange }: SliderProps) {
  const sliderWidth = width - 100;
  const trackRef = useRef<View>(null);
  const position = useRef(new Animated.Value((value / maxValue) * sliderWidth)).current;

  useEffect(() => {
    position.setValue((value / maxValue) * sliderWidth);
  }, [value, maxValue, sliderWidth, position]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {},
      onPanResponderMove: (_, gestureState) => {
        const currentVal = (value / maxValue) * sliderWidth;
        let newX = currentVal + gestureState.dx;
        newX = Math.max(0, Math.min(sliderWidth, newX));
        position.setValue(newX);
        const newValue = Math.round((newX / sliderWidth) * maxValue);
        onChange(newValue);
      },
      onPanResponderRelease: () => {},
    })
  ).current;

  const filledWidth = position.interpolate({
    inputRange: [0, sliderWidth],
    outputRange: [0, sliderWidth],
    extrapolate: 'clamp',
  });

  return (
    <View style={sliderStyles.container}>
      <View ref={trackRef} style={sliderStyles.track}>
        <Animated.View style={[sliderStyles.filledTrack, { width: filledWidth, backgroundColor: color }]} />
      </View>
      <Animated.View
        {...panResponder.panHandlers}
        style={[
          sliderStyles.thumb,
          {
            transform: [{ translateX: position }],
            backgroundColor: color,
            shadowColor: color,
          },
        ]}
      >
        <View style={sliderStyles.thumbInner} />
      </Animated.View>
    </View>
  );
}

const sliderStyles = StyleSheet.create({
  container: {
    height: 30,
    justifyContent: 'center',
    marginTop: 4,
  },
  track: {
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  filledTrack: {
    height: '100%',
    borderRadius: 2,
  },
  thumb: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderRadius: 12,
    marginLeft: -12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
    elevation: 5,
  },
  thumbInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFF',
  },
});

export default function BeautyFilterPanel({ visible, onClose, onApply, onStickersChange, onARFilterChange, onDeepAREffectChange, selectedDeepAREffect: selectedDeepARProp }: BeautyFilterPanelProps) {
  const [activeTab, setActiveTab] = useState<TabType>('deepar');
  const [selectedDeepARId, setSelectedDeepARId] = useState<string | null>(selectedDeepARProp ?? null);
  const [activeDeepARCategory, setActiveDeepARCategory] = useState<DeepARCategory>('beauty');
  useEffect(() => { setSelectedDeepARId(selectedDeepARProp ?? null); }, [selectedDeepARProp]);
  const [filterValues, setFilterValues] = useState<Record<string, number>>({});
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  const [selectedStickers, setSelectedStickers] = useState<string[]>([]);
  const [activeStickerCategory, setActiveStickerCategory] = useState<StickerCategory>('cute');
  const [selectedARFilter, setSelectedARFilter] = useState<string | null>(null);
  const [activeARCategory, setActiveARCategory] = useState<ARCategory>('masks');
  const slideAnim = useRef(new Animated.Value(height)).current;

  useEffect(() => {
    if (visible) {
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: true,
        tension: 65,
        friction: 11,
      }).start();
    } else {
      Animated.timing(slideAnim, {
        toValue: height,
        duration: 250,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, slideAnim]);

  const updateFilter = useCallback((id: string, value: number) => {
    setFilterValues(prev => ({ ...prev, [id]: value }));
    setSelectedPreset(null);
  }, []);

  const applyPreset = useCallback((preset: PresetFilter) => {
    setFilterValues(preset.settings);
    setSelectedPreset(preset.id);
    console.log('[BeautyFilter] Applied preset:', preset.name, preset.settings);
  }, []);

  const toggleSticker = useCallback((stickerId: string) => {
    setSelectedStickers(prev => {
      const isSelected = prev.includes(stickerId);
      const updated = isSelected
        ? prev.filter(id => id !== stickerId)
        : [...prev, stickerId];
      console.log('[BeautyFilter] Stickers toggled:', stickerId, 'active:', !isSelected);

      const activeStickers: ActiveSticker[] = updated.map(id => {
        const item = STICKER_ITEMS.find(s => s.id === id);
        if (!item) return null;
        return {
          id: item.id,
          emoji: item.emoji,
          name: item.name,
          position: item.position,
          scale: item.scale,
          animated: item.animated,
          animationType: item.animationType,
        } as ActiveSticker;
      }).filter((s): s is ActiveSticker => s !== null);

      onStickersChange?.(activeStickers);
      return updated;
    });
  }, [onStickersChange]);

  const selectARFilter = useCallback((filter: ARFilter) => {
    const newId = selectedARFilter === filter.id ? null : filter.id;
    setSelectedARFilter(newId);
    const activeFilter = newId ? AR_FILTERS.find(f => f.id === newId) ?? null : null;
    onARFilterChange?.(activeFilter);
    console.log('[BeautyFilter] AR filter toggled:', filter.name, 'active:', newId !== null);
  }, [selectedARFilter, onARFilterChange]);

  const resetAll = useCallback(() => {
    setFilterValues({});
    setSelectedPreset(null);
    setSelectedStickers([]);
    setSelectedARFilter(null);
    setSelectedDeepARId(null);
    onStickersChange?.([]);
    onARFilterChange?.(null);
    onDeepAREffectChange?.(null);
    console.log('[BeautyFilter] Reset all filters, stickers, AR, DeepAR');
  }, [onStickersChange, onARFilterChange, onDeepAREffectChange]);

  const handleApply = useCallback(() => {
    onApply(filterValues);
    onClose();
    console.log('[BeautyFilter] Applied filters:', filterValues, 'stickers:', selectedStickers.length);
  }, [filterValues, selectedStickers, onApply, onClose]);

  const getFilterValue = useCallback((id: string) => filterValues[id] ?? 0, [filterValues]);

  const hasActiveFilters = Object.values(filterValues).some(v => v > 0) || selectedStickers.length > 0 || selectedARFilter !== null || selectedDeepARId !== null;

  const selectDeepAR = useCallback((effectId: string) => {
    const newId = (selectedDeepARId === effectId || effectId === 'none') ? null : effectId;
    setSelectedDeepARId(newId);
    onDeepAREffectChange?.(newId);
    console.log('[BeautyFilter] DeepAR effect selected:', newId);
  }, [selectedDeepARId, onDeepAREffectChange]);

  const tabs: { id: TabType; label: string; icon: React.ReactNode }[] = [
    { id: 'deepar', label: 'DeepAR', icon: <Zap size={14} color={activeTab === 'deepar' ? '#FF2D55' : Colors.textMuted} /> },
    { id: 'ar_filters', label: 'AR Filters', icon: <Crown size={14} color={activeTab === 'ar_filters' ? '#00D4FF' : Colors.textMuted} /> },
    { id: 'presets', label: 'Presets', icon: <Sparkles size={14} color={activeTab === 'presets' ? '#FF6B8A' : Colors.textMuted} /> },
    { id: 'skin', label: 'Skin', icon: <Sun size={14} color={activeTab === 'skin' ? '#FFE4C4' : Colors.textMuted} /> },
    { id: 'makeup', label: 'Makeup', icon: <Heart size={14} color={activeTab === 'makeup' ? '#FF69B4' : Colors.textMuted} /> },
    { id: 'retouch', label: 'Retouch', icon: <Wand2 size={14} color={activeTab === 'retouch' ? '#DDA0DD' : Colors.textMuted} /> },
    { id: 'stickers', label: 'Stickers', icon: <Sticker size={14} color={activeTab === 'stickers' ? '#FFD700' : Colors.textMuted} /> },
  ];

  const arCategories: { id: ARCategory; label: string; emoji: string }[] = [
    { id: 'masks', label: 'Masks', emoji: '🐱' },
    { id: 'frames', label: 'Frames', emoji: '👑' },
    { id: 'effects', label: 'Effects', emoji: '✨' },
    { id: 'makeup_ar', label: 'AR Makeup', emoji: '💄' },
    { id: 'fantasy', label: 'Fantasy', emoji: '🧚' },
  ];

  const stickerCategories: { id: StickerCategory; label: string; emoji: string }[] = [
    { id: 'cute', label: 'Cute', emoji: '🐱' },
    { id: 'glamour', label: 'Glam', emoji: '👑' },
    { id: 'funny', label: 'Funny', emoji: '🤡' },
    { id: 'nature', label: 'Nature', emoji: '🌸' },
    { id: 'effects', label: 'Effects', emoji: '🔥' },
  ];

  const renderFilterSlider = useCallback((filter: BeautyFilter) => {
    const currentValue = getFilterValue(filter.id);
    return (
      <View key={filter.id} style={styles.filterItem}>
        <View style={styles.filterHeader}>
          <View style={styles.filterIconRow}>
            <View style={[styles.filterIconWrap, { backgroundColor: filter.color + '30' }]}>
              {filter.icon}
            </View>
            <View style={styles.filterMeta}>
              <View style={styles.filterNameRow}>
                <Text style={styles.filterName}>{filter.name}</Text>
                {filter.isFree && (
                  <View style={styles.freeBadge}>
                    <Text style={styles.freeText}>FREE</Text>
                  </View>
                )}
              </View>
              <Text style={styles.filterDesc}>{filter.description}</Text>
            </View>
          </View>
          <Text style={[styles.filterValue, { color: currentValue > 0 ? filter.color : Colors.textMuted }]}>
            {currentValue}
          </Text>
        </View>
        <CustomSlider
          value={currentValue}
          maxValue={filter.maxValue}
          color={filter.color}
          onChange={(val) => updateFilter(filter.id, val)}
        />
      </View>
    );
  }, [getFilterValue, updateFilter]);

  const renderStickerItem = useCallback((sticker: StickerItem) => {
    const isSelected = selectedStickers.includes(sticker.id);
    return (
      <TouchableOpacity
        key={sticker.id}
        style={[styles.stickerCard, isSelected && styles.stickerCardActive]}
        onPress={() => toggleSticker(sticker.id)}
        activeOpacity={0.7}
      >
        <View style={[styles.stickerPreview, isSelected && styles.stickerPreviewActive]}>
          <Text style={styles.stickerEmoji}>{sticker.emoji}</Text>
          {isSelected && (
            <View style={styles.stickerCheck}>
              <Check size={10} color="#FFF" />
            </View>
          )}
          {sticker.animated && (
            <View style={styles.animatedBadge}>
              <Sparkles size={8} color="#FFD700" />
            </View>
          )}
        </View>
        <Text style={[styles.stickerName, isSelected && styles.stickerNameActive]} numberOfLines={1}>
          {sticker.name}
        </Text>
        <View style={styles.stickerFreeBadge}>
          <Text style={styles.stickerFreeText}>FREE</Text>
        </View>
      </TouchableOpacity>
    );
  }, [selectedStickers, toggleSticker]);

  if (!visible) return null;

  const filteredStickers = STICKER_ITEMS.filter(s => s.category === activeStickerCategory);

  return (
    <Modal visible={visible} transparent animationType="none">
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
        <Animated.View style={[styles.panel, { transform: [{ translateY: slideAnim }] }]}>
          <LinearGradient
            colors={['#1A1A2E', '#16162A', '#0F0F20']}
            style={styles.panelGradient}
          >
            <View style={styles.handle} />

            <View style={styles.panelHeader}>
              <View style={styles.headerLeft}>
                <Sparkles size={20} color="#FF6B8A" />
                <Text style={styles.panelTitle}>Beauty Studio</Text>
                <View style={styles.hdBadge}>
                  <Text style={styles.hdText}>HD</Text>
                </View>
                <View style={styles.allFreeBadge}>
                  <Text style={styles.allFreeText}>ALL FREE</Text>
                </View>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <X size={20} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.tabScrollRow}
              contentContainerStyle={styles.tabScrollContent}
            >
              {tabs.map(tab => (
                <TouchableOpacity
                  key={tab.id}
                  style={[styles.tab, activeTab === tab.id && styles.tabActive]}
                  onPress={() => setActiveTab(tab.id)}
                >
                  {tab.icon}
                  <Text style={[styles.tabText, activeTab === tab.id && styles.tabTextActive]}>
                    {tab.label}
                  </Text>
                  {activeTab === tab.id && <View style={styles.tabIndicator} />}
                </TouchableOpacity>
              ))}
            </ScrollView>

            <ScrollView
              style={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollInner}
            >
              {activeTab === 'presets' && (
                <View style={styles.presetsGrid}>
                  {PRESET_FILTERS.map(preset => (
                    <TouchableOpacity
                      key={preset.id}
                      style={[
                        styles.presetCard,
                        selectedPreset === preset.id && styles.presetCardActive,
                      ]}
                      onPress={() => applyPreset(preset)}
                      activeOpacity={0.7}
                    >
                      <LinearGradient
                        colors={[...preset.gradientColors]}
                        style={[styles.presetPreview, selectedPreset === preset.id && styles.presetPreviewActive]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                      >
                        <Text style={styles.presetEmoji}>{preset.preview}</Text>
                        {selectedPreset === preset.id && (
                          <View style={styles.presetCheck}>
                            <Check size={12} color="#FFF" />
                          </View>
                        )}
                      </LinearGradient>
                      <Text style={[
                        styles.presetName,
                        selectedPreset === preset.id && styles.presetNameActive,
                      ]} numberOfLines={1}>
                        {preset.name}
                      </Text>
                      <View style={styles.presetFreeBadge}>
                        <Text style={styles.presetFreeText}>FREE</Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {activeTab === 'skin' && (
                <View style={styles.filtersSection}>
                  <View style={styles.sectionHeader}>
                    <Sun size={16} color="#FFE4C4" />
                    <Text style={styles.sectionTitle}>HD Skin Enhancement</Text>
                    <View style={styles.sectionBadge}>
                      <Text style={styles.sectionBadgeText}>7 Filters</Text>
                    </View>
                  </View>
                  <Text style={styles.sectionSubtitle}>
                    Advanced HD skin smoothing, brightening, and perfecting
                  </Text>
                  {SKIN_FILTERS.map(renderFilterSlider)}
                </View>
              )}

              {activeTab === 'makeup' && (
                <View style={styles.filtersSection}>
                  <View style={styles.sectionHeader}>
                    <Heart size={16} color="#FF69B4" />
                    <Text style={styles.sectionTitle}>HD Makeup Effects</Text>
                    <View style={styles.sectionBadge}>
                      <Text style={styles.sectionBadgeText}>8 Filters</Text>
                    </View>
                  </View>
                  <Text style={styles.sectionSubtitle}>
                    Professional makeup effects with HD quality rendering
                  </Text>
                  {MAKEUP_FILTERS.map(renderFilterSlider)}
                </View>
              )}

              {activeTab === 'retouch' && (
                <View style={styles.filtersSection}>
                  <View style={styles.sectionHeader}>
                    <Wand2 size={16} color="#DDA0DD" />
                    <Text style={styles.sectionTitle}>Face Retouch</Text>
                    <View style={styles.sectionBadge}>
                      <Text style={styles.sectionBadgeText}>6 Filters</Text>
                    </View>
                  </View>
                  <Text style={styles.sectionSubtitle}>
                    Subtle face reshaping and feature enhancement
                  </Text>
                  {RETOUCH_FILTERS.map(renderFilterSlider)}
                </View>
              )}

              {activeTab === 'deepar' && (
                <View style={styles.stickersSection}>
                  <View style={styles.sectionHeader}>
                    <Zap size={16} color="#FF2D55" />
                    <Text style={styles.sectionTitle}>DeepAR Beauty & Filters</Text>
                    {selectedDeepARId && (
                      <View style={[styles.stickerCountBadge, { borderColor: 'rgba(255,45,85,0.3)', backgroundColor: 'rgba(255,45,85,0.15)' }]}>
                        <Text style={[styles.stickerCountText, { color: '#FF2D55' }]}>Active</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.sectionSubtitle}>
                    Real-time AI face filters powered by DeepAR. Works on web & mobile.
                  </Text>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.stickerCatScroll}
                    contentContainerStyle={styles.stickerCatContent}
                  >
                    {(['beauty','makeup','masks','fun','fantasy'] as DeepARCategory[]).map((cat) => (
                      <TouchableOpacity
                        key={cat}
                        style={[styles.stickerCatChip, activeDeepARCategory === cat && styles.stickerCatChipActive]}
                        onPress={() => setActiveDeepARCategory(cat)}
                      >
                        <Text style={styles.stickerCatLabel}>
                          {cat === 'beauty' ? '✨ Beauty' : cat === 'makeup' ? '💄 Makeup' : cat === 'masks' ? '🎭 Masks' : cat === 'fun' ? '🔥 Fun' : '🧚 Fantasy'}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>

                  <View style={styles.stickersGrid}>
                    {DEEPAR_EFFECTS.filter(e => e.category === activeDeepARCategory).map((e) => {
                      const isSelected = selectedDeepARId === e.id;
                      return (
                        <TouchableOpacity
                          key={e.id}
                          style={[styles.stickerCard, isSelected && styles.stickerCardActive]}
                          onPress={() => selectDeepAR(e.id)}
                          activeOpacity={0.7}
                          testID={`deepar-effect-${e.id}`}
                        >
                          <View style={[styles.stickerPreview, isSelected && { borderColor: '#FF2D55', backgroundColor: 'rgba(255,45,85,0.12)' }]}>
                            <Text style={styles.stickerEmoji}>{e.emoji}</Text>
                            {isSelected && (
                              <View style={[styles.stickerCheck, { backgroundColor: '#FF2D55' }]}>
                                <Check size={10} color="#FFF" />
                              </View>
                            )}
                            <View style={[styles.arBadge, { backgroundColor: 'rgba(255,45,85,0.85)' }]}>
                              <Text style={styles.arBadgeText}>LIVE</Text>
                            </View>
                          </View>
                          <Text style={[styles.stickerName, isSelected && { color: '#FF2D55' }]} numberOfLines={1}>
                            {e.name}
                          </Text>
                          <View style={styles.stickerFreeBadge}>
                            <Text style={styles.stickerFreeText}>FREE</Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}

              {activeTab === 'ar_filters' && (
                <View style={styles.stickersSection}>
                  <View style={styles.sectionHeader}>
                    <Crown size={16} color="#00D4FF" />
                    <Text style={styles.sectionTitle}>Face AR Filters</Text>
                    {selectedARFilter && (
                      <View style={[styles.stickerCountBadge, { borderColor: 'rgba(0,212,255,0.3)', backgroundColor: 'rgba(0,212,255,0.15)' }]}>
                        <Text style={[styles.stickerCountText, { color: '#00D4FF' }]}>1 active</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.sectionSubtitle}>
                    Real-time face AR masks, effects & overlays for your broadcast
                  </Text>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.stickerCatScroll}
                    contentContainerStyle={styles.stickerCatContent}
                  >
                    {arCategories.map(cat => (
                      <TouchableOpacity
                        key={cat.id}
                        style={[styles.stickerCatChip, activeARCategory === cat.id && styles.arCatChipActive]}
                        onPress={() => setActiveARCategory(cat.id)}
                      >
                        <Text style={styles.stickerCatEmoji}>{cat.emoji}</Text>
                        <Text style={[styles.stickerCatLabel, activeARCategory === cat.id && styles.arCatLabelActive]}>
                          {cat.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>

                  <View style={styles.stickersGrid}>
                    {AR_FILTERS.filter(f => f.category === activeARCategory).map(arFilter => {
                      const isSelected = selectedARFilter === arFilter.id;
                      return (
                        <TouchableOpacity
                          key={arFilter.id}
                          style={[styles.stickerCard, isSelected && styles.stickerCardActive]}
                          onPress={() => selectARFilter(arFilter)}
                          activeOpacity={0.7}
                        >
                          <View style={[styles.arPreview, isSelected && styles.arPreviewActive]}>
                            <Text style={styles.stickerEmoji}>{arFilter.preview}</Text>
                            {isSelected && (
                              <View style={styles.arCheck}>
                                <Check size={10} color="#FFF" />
                              </View>
                            )}
                            <View style={styles.arBadge}>
                              <Text style={styles.arBadgeText}>AR</Text>
                            </View>
                          </View>
                          <Text style={[styles.stickerName, isSelected && styles.arNameActive]} numberOfLines={1}>
                            {arFilter.name}
                          </Text>
                          <View style={styles.stickerFreeBadge}>
                            <Text style={styles.stickerFreeText}>FREE</Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}

              {activeTab === 'stickers' && (
                <View style={styles.stickersSection}>
                  <View style={styles.sectionHeader}>
                    <Sticker size={16} color="#FFD700" />
                    <Text style={styles.sectionTitle}>Beauty Stickers</Text>
                    {selectedStickers.length > 0 && (
                      <View style={styles.stickerCountBadge}>
                        <Text style={styles.stickerCountText}>{selectedStickers.length} active</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.sectionSubtitle}>
                    Fun animated stickers for your live broadcast
                  </Text>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.stickerCatScroll}
                    contentContainerStyle={styles.stickerCatContent}
                  >
                    {stickerCategories.map(cat => (
                      <TouchableOpacity
                        key={cat.id}
                        style={[styles.stickerCatChip, activeStickerCategory === cat.id && styles.stickerCatChipActive]}
                        onPress={() => setActiveStickerCategory(cat.id)}
                      >
                        <Text style={styles.stickerCatEmoji}>{cat.emoji}</Text>
                        <Text style={[styles.stickerCatLabel, activeStickerCategory === cat.id && styles.stickerCatLabelActive]}>
                          {cat.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>

                  <View style={styles.stickersGrid}>
                    {filteredStickers.map(renderStickerItem)}
                  </View>
                </View>
              )}
            </ScrollView>

            <View style={styles.bottomActions}>
              {hasActiveFilters && (
                <TouchableOpacity style={styles.resetBtn} onPress={resetAll}>
                  <Text style={styles.resetText}>Reset All</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={[styles.applyBtn, !hasActiveFilters && styles.applyBtnDisabled]}
                onPress={handleApply}
                activeOpacity={0.8}
              >
                <LinearGradient
                  colors={hasActiveFilters ? ['#FF2D55', '#FF6B8A'] : ['#333', '#444']}
                  style={styles.applyGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                >
                  <Sparkles size={18} color="#FFF" />
                  <Text style={styles.applyText}>
                    {hasActiveFilters ? 'Apply Beauty' : 'No Filters Selected'}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  panel: {
    maxHeight: height * 0.82,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  panelGradient: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 30,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 8,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  panelTitle: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '700' as const,
  },
  hdBadge: {
    backgroundColor: 'rgba(255,45,85,0.2)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: 'rgba(255,45,85,0.4)',
  },
  hdText: {
    color: '#FF2D55',
    fontSize: 9,
    fontWeight: '900' as const,
    letterSpacing: 1,
  },
  allFreeBadge: {
    backgroundColor: '#34C75920',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: '#34C75940',
  },
  allFreeText: {
    color: '#34C759',
    fontSize: 9,
    fontWeight: '800' as const,
    letterSpacing: 0.5,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabScrollRow: {
    maxHeight: 44,
    marginBottom: 8,
  },
  tabScrollContent: {
    paddingHorizontal: 16,
    gap: 4,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    position: 'relative',
    gap: 5,
  },
  tabActive: {},
  tabText: {
    color: Colors.textMuted,
    fontSize: 13,
    fontWeight: '600' as const,
  },
  tabTextActive: {
    color: '#FFF',
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 14,
    right: 14,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#FF2D55',
  },
  scrollContent: {
    maxHeight: height * 0.48,
  },
  scrollInner: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  presetsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  presetCard: {
    width: (width - 76) / 4,
    alignItems: 'center',
    gap: 5,
  },
  presetCardActive: {},
  presetPreview: {
    width: (width - 76) / 4,
    height: (width - 76) / 4,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  presetPreviewActive: {
    borderColor: '#FF2D55',
  },
  presetEmoji: {
    fontSize: 26,
  },
  presetCheck: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FF2D55',
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetName: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: '600' as const,
    textAlign: 'center' as const,
  },
  presetNameActive: {
    color: '#FFF',
  },
  presetFreeBadge: {
    backgroundColor: '#34C75915',
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  presetFreeText: {
    color: '#34C759',
    fontSize: 8,
    fontWeight: '700' as const,
  },
  filtersSection: {
    gap: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  sectionTitle: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700' as const,
    flex: 1,
  },
  sectionBadge: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  sectionBadgeText: {
    color: Colors.textMuted,
    fontSize: 10,
    fontWeight: '600' as const,
  },
  sectionSubtitle: {
    color: Colors.textMuted,
    fontSize: 12,
    marginBottom: 12,
  },
  filterItem: {
    marginBottom: 16,
  },
  filterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  filterIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  filterIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterMeta: {
    flex: 1,
  },
  filterNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  filterName: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600' as const,
  },
  freeBadge: {
    backgroundColor: '#34C75920',
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  freeText: {
    color: '#34C759',
    fontSize: 8,
    fontWeight: '800' as const,
  },
  filterDesc: {
    color: Colors.textMuted,
    fontSize: 11,
    marginTop: 1,
  },
  filterValue: {
    fontSize: 16,
    fontWeight: '700' as const,
    minWidth: 32,
    textAlign: 'right' as const,
  },
  stickersSection: {
    gap: 4,
  },
  stickerCountBadge: {
    backgroundColor: 'rgba(255,215,0,0.15)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.3)',
  },
  stickerCountText: {
    color: '#FFD700',
    fontSize: 10,
    fontWeight: '700' as const,
  },
  stickerCatScroll: {
    marginTop: 8,
    marginBottom: 12,
    maxHeight: 36,
  },
  stickerCatContent: {
    gap: 8,
  },
  stickerCatChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  stickerCatChipActive: {
    backgroundColor: 'rgba(255,45,85,0.15)',
    borderColor: 'rgba(255,45,85,0.4)',
  },
  stickerCatEmoji: {
    fontSize: 14,
  },
  stickerCatLabel: {
    color: Colors.textMuted,
    fontSize: 12,
    fontWeight: '600' as const,
  },
  stickerCatLabelActive: {
    color: '#FFF',
  },
  stickersGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  stickerCard: {
    width: (width - 70) / 4,
    alignItems: 'center',
    gap: 4,
  },
  stickerCardActive: {},
  stickerPreview: {
    width: (width - 70) / 4,
    height: (width - 70) / 4,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  stickerPreviewActive: {
    borderColor: '#FFD700',
    backgroundColor: 'rgba(255,215,0,0.08)',
  },
  stickerEmoji: {
    fontSize: 30,
  },
  stickerCheck: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#FFD700',
    alignItems: 'center',
    justifyContent: 'center',
  },
  animatedBadge: {
    position: 'absolute',
    bottom: 3,
    right: 3,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stickerName: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: '600' as const,
    textAlign: 'center' as const,
  },
  stickerNameActive: {
    color: '#FFD700',
  },
  arCatChipActive: {
    backgroundColor: 'rgba(0,212,255,0.15)',
    borderColor: 'rgba(0,212,255,0.4)',
  },
  arCatLabelActive: {
    color: '#FFF',
  },
  arPreview: {
    width: (width - 70) / 4,
    height: (width - 70) / 4,
    borderRadius: 16,
    backgroundColor: 'rgba(0,212,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(0,212,255,0.15)',
  },
  arPreviewActive: {
    borderColor: '#00D4FF',
    backgroundColor: 'rgba(0,212,255,0.12)',
  },
  arCheck: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#00D4FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arBadge: {
    position: 'absolute',
    bottom: 3,
    right: 3,
    backgroundColor: 'rgba(0,212,255,0.8)',
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  arBadgeText: {
    color: '#FFF',
    fontSize: 7,
    fontWeight: '900' as const,
    letterSpacing: 0.5,
  },
  arNameActive: {
    color: '#00D4FF',
  },
  stickerFreeBadge: {
    backgroundColor: '#34C75915',
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  stickerFreeText: {
    color: '#34C759',
    fontSize: 8,
    fontWeight: '700' as const,
  },
  bottomActions: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 10,
    alignItems: 'center',
  },
  resetBtn: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  resetText: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '600' as const,
  },
  applyBtn: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  applyBtnDisabled: {
    opacity: 0.5,
  },
  applyGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  applyText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700' as const,
  },
});
