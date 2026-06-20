import React, { useState, useCallback, useRef, useMemo, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  StatusBar, Dimensions, Animated, FlatList, Modal, ActivityIndicator, Alert, Image,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import {
  ArrowLeft, Crown, Star, Shield, Sparkles, Check,
  Zap, Frame, UserCircle, Lock, CircleDot, Clock, X,
  Calendar, Palette, Gem,
} from 'lucide-react-native';
import Colors from '../constants/colors';
import { mockVipPackages, mockAvatarFrames, mockEntryEffects, mockBroadcastThemes, DURATION_OPTIONS } from '../mocks/data';
import { AvatarFrame, EntryEffect, BroadcastTheme, ItemDuration, DurationOption, VipPackage, AnimationFile } from '../types';
import FeatureGate from '../components/FeatureGate';
import FrameSvgaPreview, { frameHasSvga } from '../components/FrameSvgaPreview';
import { listFrames, mapApiFrameToAvatarFrame, listOwnedFrames, mapOwnedFrameToAvatarFrame, purchaseFrame, equipFrameOnProfile, getCurrentUser, listEntries, mapApiEntryToEntryEffect, listOwnedEntries, mapOwnedEntryToEntryEffect, purchaseEntry, equipEntryOnProfile, listThemes, mapApiThemeToBroadcastTheme, listOwnedThemes, mapOwnedThemeToBroadcastTheme, purchaseTheme, equipThemeOnProfile, resolveEquippedThemeImageUrl } from '../lib/api';
import { setEquippedThemeUrl } from '../lib/equipped-theme-storage';
import { useFrame } from '../providers/FrameProvider';
import { useAuth } from '../providers/AuthProvider';
import { useAdminSettings } from '../providers/AdminSettingsProvider';
import type { RootStackParamList } from '../types/navigation';

const { width } = Dimensions.get('window');

type VipStoreNavigation = NativeStackNavigationProp<RootStackParamList, 'VipStore'>;
type StoreTab = 'vip' | 'frames' | 'effects' | 'themes';

const RARITY_COLORS: Record<string, string> = {
  common: '#8E8E93',
  rare: '#0A84FF',
  epic: '#A594FF',
  legendary: '#FFD700',
};

const RARITY_BG: Record<string, readonly [string, string]> = {
  common: ['#2C2C3A', '#1E1E2E'] as const,
  rare: ['#0A2A5E', '#0D1B3E'] as const,
  epic: ['#2E1B5E', '#1A0E3E'] as const,
  legendary: ['#3E2A00', '#2A1A00'] as const,
};

const formatExpiry = (expiresAt?: number): string => {
  if (!expiresAt) return '';
  const now = Date.now();
  const diff = expiresAt - now;
  if (diff <= 0) return 'Expired';
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  if (days > 0) return `${days}d ${hours}h left`;
  return `${hours}h left`;
};

const getDurationPrice = (basePrice: number, option: DurationOption): number => {
  return Math.round(basePrice * option.multiplier);
};

const durationKeyFromDays = (days?: number): ItemDuration => {
  if (days === 3) return '3days';
  if (days === 30) return '30days';
  return '7days';
};

const isBackendAuthToken = (value?: string | null): boolean =>
  Boolean(value && !value.startsWith('local_'));

const isApiCatalogId = (id: string): boolean => /^[a-f0-9]{24}$/i.test(id);

const isBackendEntryId = (id: string, apiEntryIds: Set<string>): boolean =>
  apiEntryIds.has(id) || isApiCatalogId(id);

const resolveEntryPurchaseDays = (durationDays?: number): number => {
  const days = Number(durationDays);
  if (days === 3 || days === 7 || days === 30) return days;
  return 7;
};

const normalizeEntryId = (value: string): string => String(value).trim().toLowerCase();

export default function VipStoreScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<VipStoreNavigation>();
  const [activeTab, setActiveTab] = useState<StoreTab>('vip');
  const [selectedVip, setSelectedVip] = useState<string>('vip2');
  const [frameOverrides, setFrameOverrides] = useState<Record<string, Partial<AvatarFrame>>>({});
  const [effectOverrides, setEffectOverrides] = useState<Record<string, Partial<EntryEffect>>>({});
  const [selectedFrame, setSelectedFrame] = useState<string | null>(null);
  const [selectedEffect, setSelectedEffect] = useState<string | null>(null);
  const [themeOverrides, setThemeOverrides] = useState<Record<string, Partial<BroadcastTheme>>>({});

  const [selectedTheme, setSelectedTheme] = useState<string | null>(null);
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const tabIndicatorAnim = useRef(new Animated.Value(0)).current;

  const [showBuyModal, setShowBuyModal] = useState<boolean>(false);
  const [buyTarget, setBuyTarget] = useState<{
    type: 'frame' | 'effect' | 'theme';
    id: string;
    name: string;
    price: number;
    colors: readonly [string, string];
    preview: string;
    imageUrl?: string;
    animationFile?: AnimationFile;
    durationDays?: number;
  } | null>(null);
  const [selectedDuration, setSelectedDuration] = useState<ItemDuration>('7days');
  const { equippedFrame, equipFrame } = useFrame();
  const { user: authUser, token, updateLocalUser } = useAuth();
  const isBackendAuthed = isBackendAuthToken(token);
  const { settings: adminSettings, managedFrames, managedEffects } = useAdminSettings();
  const [apiFrames, setApiFrames] = useState<AvatarFrame[]>([]);
  const [framesLoading, setFramesLoading] = useState(false);
  const [framesError, setFramesError] = useState<string | null>(null);
  const [apiEntries, setApiEntries] = useState<EntryEffect[]>([]);
  const [entriesLoading, setEntriesLoading] = useState(false);
  const [entriesError, setEntriesError] = useState<string | null>(null);
  const [apiThemes, setApiThemes] = useState<BroadcastTheme[]>([]);
  const [themesLoading, setThemesLoading] = useState(false);
  const [themesError, setThemesError] = useState<string | null>(null);
  const [buying, setBuying] = useState(false);

  const {
    data: liveUser,
    refetch: refetchLiveUser,
  } = useQuery({
    queryKey: ['current-user', token],
    queryFn: getCurrentUser,
    enabled: isBackendAuthed,
  });

  const userCoins = liveUser?.coins ?? authUser?.coins ?? 0;

  useEffect(() => {
    if (!liveUser) return;
    void updateLocalUser({
      coins: liveUser.coins,
      frameUrl: liveUser.frameUrl,
      entryEffectUrl: liveUser.entryEffectUrl,
      equippedEntryId: liveUser.equippedEntryId ?? undefined,
      themeUrl: liveUser.themeUrl,
      equippedThemeId: liveUser.equippedThemeId,
    });

    if (!isBackendAuthed) return;

    const now = Date.now();
    const normalizeId = (value: string) => String(value).trim().toLowerCase();
    const equippedId = liveUser.equippedEntryId ? normalizeId(liveUser.equippedEntryId) : '';

    if (!liveUser.ownedEntries?.length) return;

    const ownedOverrides: Record<string, Partial<EntryEffect>> = {};
    for (const owned of liveUser.ownedEntries) {
      if (!owned.entryId || !owned.expiresAt) continue;
      const expiresAt = new Date(owned.expiresAt).getTime();
      if (!Number.isFinite(expiresAt) || expiresAt <= now) continue;
      ownedOverrides[owned.entryId] = {
        isOwned: true,
        isEquipped: equippedId === normalizeId(owned.entryId),
        expiresAt,
      };
    }
    if (Object.keys(ownedOverrides).length > 0) {
      setEffectOverrides(prev => ({ ...prev, ...ownedOverrides }));
    }
  }, [liveUser, isBackendAuthed, updateLocalUser]);

  const apiFrameIds = useMemo(() => new Set(apiFrames.map(f => f.id)), [apiFrames]);
  const apiEntryIds = useMemo(() => new Set(apiEntries.map(e => e.id)), [apiEntries]);
  const apiThemeIds = useMemo(() => new Set(apiThemes.map(t => t.id)), [apiThemes]);

  const syncOwnedFrames = useCallback(async () => {
    if (!isBackendAuthed) return;
    try {
      const owned = await listOwnedFrames();
      const overrides: Record<string, Partial<AvatarFrame>> = {};
      for (const item of owned.items) {
        const mapped = mapOwnedFrameToAvatarFrame(item, owned.equippedFrameId);
        if (mapped) {
          overrides[item.frameId] = {
            isOwned: true,
            isEquipped: mapped.isEquipped,
            expiresAt: mapped.expiresAt,
          };
        }
      }
      setFrameOverrides(prev => ({ ...prev, ...overrides }));

      const equippedItem = owned.items.find(item => item.frameId === owned.equippedFrameId);
      const equippedMapped = equippedItem
        ? mapOwnedFrameToAvatarFrame(equippedItem, owned.equippedFrameId)
        : null;
      if (equippedMapped) {
        equipFrame(equippedMapped);
      }
      if (owned.frameUrl) {
        await updateLocalUser({ frameUrl: owned.frameUrl });
      }
    } catch (err) {
      console.log('[VipStore] Failed to load owned frames:', err);
    }
  }, [isBackendAuthed, equipFrame, updateLocalUser]);

  const loadApiFrames = useCallback(async () => {
    setFramesLoading(true);
    setFramesError(null);
    try {
      const data = await listFrames({ limit: 100 });
      setApiFrames(data.items.map(item => mapApiFrameToAvatarFrame(item)));
      if (isBackendAuthed) {
        await syncOwnedFrames();
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load frames';
      setFramesError(message);
      setApiFrames([]);
    } finally {
      setFramesLoading(false);
    }
  }, [isBackendAuthed, syncOwnedFrames]);

  const syncOwnedEntries = useCallback(async (catalogIds: string[] = []) => {
    if (!isBackendAuthed) return;
    try {
      const owned = await listOwnedEntries();
      const normalizeId = (value: string) => String(value).trim().toLowerCase();
      const ownedIdSet = new Set(owned.items.map(item => normalizeId(item.entryId)));
      const overrides: Record<string, Partial<EntryEffect>> = {};
      if (catalogIds.length > 0) {
        for (const id of catalogIds) {
          if (!ownedIdSet.has(normalizeId(id))) {
            overrides[id] = { isOwned: false, isEquipped: false, expiresAt: undefined };
          }
        }
      }
      for (const item of owned.items) {
        const mapped = mapOwnedEntryToEntryEffect(item, owned.equippedEntryId);
        overrides[item.entryId] = mapped
          ? {
              isOwned: true,
              isEquipped: mapped.isEquipped,
              expiresAt: mapped.expiresAt,
            }
          : {
              isOwned: true,
              isEquipped: owned.equippedEntryId != null && normalizeId(item.entryId) === normalizeId(owned.equippedEntryId),
              expiresAt: item.expiresAt ? new Date(item.expiresAt).getTime() : undefined,
            };
      }
      setEffectOverrides(prev => ({ ...prev, ...overrides }));
      await updateLocalUser({
        entryEffectUrl: owned.entryEffectUrl || '',
        equippedEntryId: owned.equippedEntryId ?? undefined,
      });
    } catch (err) {
      console.log('[VipStore] Failed to load owned entries:', err);
    }
  }, [isBackendAuthed, updateLocalUser]);

  const syncOwnedThemes = useCallback(async (catalogIds: string[], resetUnowned = true) => {
    if (!isBackendAuthed || catalogIds.length === 0) return;
    try {
      const owned = await listOwnedThemes();
      const ownedIdSet = new Set(owned.items.map(item => item.themeId));
      const overrides: Record<string, Partial<BroadcastTheme>> = {};
      if (resetUnowned) {
        for (const id of catalogIds) {
          if (!ownedIdSet.has(id)) {
            overrides[id] = { isOwned: false, isEquipped: false, expiresAt: undefined };
          }
        }
      }
      for (const item of owned.items) {
        if (!catalogIds.includes(item.themeId)) continue;
        const mapped = mapOwnedThemeToBroadcastTheme(item, owned.equippedThemeId);
        overrides[item.themeId] = mapped
          ? {
              isOwned: true,
              isEquipped: mapped.isEquipped,
              expiresAt: mapped.expiresAt,
            }
          : {
              isOwned: true,
              isEquipped: owned.equippedThemeId === item.themeId,
              expiresAt: item.expiresAt ? new Date(item.expiresAt).getTime() : undefined,
            };
      }
      setThemeOverrides(prev => ({ ...prev, ...overrides }));
      const resolvedUrl = resolveEquippedThemeImageUrl({
        themeUrl: owned.themeUrl,
        equippedThemeId: owned.equippedThemeId,
        ownedItems: owned.items,
      });
      if (resolvedUrl) {
        await setEquippedThemeUrl(resolvedUrl);
        await updateLocalUser({ themeUrl: owned.themeUrl || resolvedUrl });
      } else {
        await setEquippedThemeUrl('');
      }
    } catch (err) {
      console.log('[VipStore] Failed to load owned themes:', err);
    }
  }, [isBackendAuthed, updateLocalUser]);

  useEffect(() => {
    if (activeTab === 'frames') {
      void loadApiFrames();
    }
  }, [activeTab, loadApiFrames]);

  const loadApiEntries = useCallback(async () => {
    setEntriesLoading(true);
    setEntriesError(null);
    try {
      const data = await listEntries({ limit: 100 });
      const mapped = data.items.map(item => mapApiEntryToEntryEffect(item));
      setApiEntries(mapped);
      if (isBackendAuthed) {
        await syncOwnedEntries(mapped.map(e => e.id));
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load entries';
      setEntriesError(message);
      setApiEntries([]);
    } finally {
      setEntriesLoading(false);
    }
  }, [isBackendAuthed, syncOwnedEntries]);

  useEffect(() => {
    if (activeTab === 'effects') {
      void loadApiEntries();
    }
  }, [activeTab, loadApiEntries]);

  const loadApiThemes = useCallback(async () => {
    setThemesLoading(true);
    setThemesError(null);
    try {
      const data = await listThemes({ limit: 100 });
      const mapped = data.items.map(item => mapApiThemeToBroadcastTheme(item));
      setApiThemes(mapped);
      if (isBackendAuthed) {
        await syncOwnedThemes(mapped.map(t => t.id));
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load themes';
      setThemesError(message);
      setApiThemes([]);
    } finally {
      setThemesLoading(false);
    }
  }, [isBackendAuthed, syncOwnedThemes]);

  useEffect(() => {
    if (activeTab === 'themes') {
      void loadApiThemes();
    }
    // Reload catalog when the themes tab is opened only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const frames = useMemo<AvatarFrame[]>(() => {
    const source = apiFrames.length > 0
      ? apiFrames
      : (() => {
          const adminIds = new Set(managedFrames.map(f => f.id));
          const mockOnly = mockAvatarFrames.filter(f => !adminIds.has(f.id));
          return [...managedFrames, ...mockOnly];
        })();
    return source.map(f => ({ ...f, ...(frameOverrides[f.id] ?? {}) }));
  }, [apiFrames, managedFrames, frameOverrides]);

  const effects = useMemo<EntryEffect[]>(() => {
    const source = apiEntries.length > 0
      ? apiEntries
      : (() => {
          const adminIds = new Set(managedEffects.map(e => e.id));
          const mockOnly = mockEntryEffects.filter(e => !adminIds.has(e.id));
          return [...managedEffects, ...mockOnly];
        })();
    return source.map(e => {
      const override = effectOverrides[e.id];
      if (!override) return e;
      return {
        ...e,
        ...override,
        isOwned: 'isOwned' in override ? Boolean(override.isOwned) : e.isOwned,
        isEquipped: 'isEquipped' in override ? Boolean(override.isEquipped) : e.isEquipped,
      };
    });
  }, [apiEntries, managedEffects, effectOverrides]);

  const themes = useMemo<BroadcastTheme[]>(() => {
    const source = apiThemes.length > 0 ? apiThemes : mockBroadcastThemes;
    return source.map(t => {
      const override = themeOverrides[t.id];
      if (!override) return t;
      return {
        ...t,
        ...override,
        isOwned: override.isOwned ?? t.isOwned,
        isEquipped: override.isEquipped ?? t.isEquipped,
      };
    });
  }, [apiThemes, themeOverrides]);

  const vipPackages = useMemo<VipPackage[]>(() => {
    const sv = adminSettings.superVipSettings;
    return mockVipPackages.map((pkg) => {
      if (!pkg.isSuperVip) return pkg;
      const dailyCoins = parseInt(sv.dailyCoins, 10) || 0;
      const days = parseInt(sv.durationDays, 10) || 30;
      const price = parseInt(sv.price, 10) || pkg.price;
      const frameName = managedFrames.find(f => f.id === sv.includedFrameId)?.name;
      const effectName = managedEffects.find(e => e.id === sv.includedEntryEffectId)?.name;
      return {
        ...pkg,
        price,
        duration: `${days} days`,
        dailyCoins,
        includedFrameId: sv.includedFrameId || undefined,
        includedEntryEffectId: sv.includedEntryEffectId || undefined,
        perks: [
          `${dailyCoins} Coins Daily`,
          frameName ? `Frame: ${frameName}` : 'Exclusive Frame',
          effectName ? `Entry: ${effectName}` : 'Exclusive Entry',
          'Super VIP Badge',
          'All Crown Perks',
          'Priority Everything',
        ],
      };
    });
  }, [adminSettings.superVipSettings, managedFrames, managedEffects]);

  const handleTabChange = useCallback((tab: StoreTab) => {
    setActiveTab(tab);
    const toValue = tab === 'vip' ? 0 : tab === 'frames' ? 1 : tab === 'effects' ? 2 : 3;
    Animated.spring(tabIndicatorAnim, {
      toValue,
      useNativeDriver: true,
      tension: 280,
      friction: 22,
    }).start();
  }, [tabIndicatorAnim]);

  const handleSelectVip = useCallback((id: string) => {
    setSelectedVip(id);
    Animated.sequence([
      Animated.spring(scaleAnim, { toValue: 1.03, useNativeDriver: true, tension: 200, friction: 8 }),
      Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, tension: 200, friction: 8 }),
    ]).start();
  }, [scaleAnim]);

  const handleEquipFrame = useCallback(async (id: string) => {
    const frame = frames.find(f => f.id === id);
    if (!frame) return;
    const isCurrentlyEquipped = equippedFrame?.id === id;

    if (apiFrameIds.has(id) && isBackendAuthed) {
      try {
        const result = await equipFrameOnProfile(isCurrentlyEquipped ? null : id);
        setFrameOverrides(prev => {
          const next: Record<string, Partial<AvatarFrame>> = {};
          frames.forEach(f => {
            next[f.id] = {
              ...(prev[f.id] ?? {}),
              isEquipped: !isCurrentlyEquipped && f.id === id,
            };
          });
          return next;
        });
        if (isCurrentlyEquipped) {
          equipFrame(null);
          await updateLocalUser({ frameUrl: '' });
        } else if (result.frame) {
          equipFrame(mapApiFrameToAvatarFrame(result.frame, {
            isOwned: true,
            isEquipped: true,
            expiresAt: result.expiresAt ? new Date(result.expiresAt).getTime() : frame.expiresAt,
          }));
          await updateLocalUser({ frameUrl: result.frameUrl });
        }
      } catch (err) {
        Alert.alert('Equip failed', err instanceof Error ? err.message : 'Could not equip frame');
      }
      return;
    }

    setFrameOverrides(prev => {
      const next: Record<string, Partial<AvatarFrame>> = {};
      frames.forEach(f => {
        next[f.id] = { ...(prev[f.id] ?? {}), isEquipped: f.id === id ? !isCurrentlyEquipped : false };
      });
      return next;
    });
    equipFrame(isCurrentlyEquipped ? null : frame);
  }, [frames, equippedFrame, equipFrame, apiFrameIds, isBackendAuthed, updateLocalUser]);

  const openBuyFrameModal = useCallback((item: AvatarFrame) => {
    const isApiFrame = apiFrameIds.has(item.id);
    if (isApiFrame) {
      void refetchLiveUser();
    }
    setBuyTarget({
      type: 'frame',
      id: item.id,
      name: item.name,
      price: item.price,
      colors: item.colors,
      preview: item.preview,
      animationFile: item.animationFile,
      durationDays: item.durationDays,
    });
    setSelectedDuration(isApiFrame ? durationKeyFromDays(item.durationDays) : '7days');
    setShowBuyModal(true);
  }, [apiFrameIds, refetchLiveUser]);

  const openBuyEffectModal = useCallback((item: EntryEffect) => {
    const isApiEntry = isBackendEntryId(item.id, apiEntryIds);
    if (isApiEntry) {
      void refetchLiveUser();
    }
    const catalogDays = item.durationDays ?? 7;
    setBuyTarget({
      type: 'effect',
      id: item.id,
      name: item.name,
      price: item.price,
      colors: item.colors,
      preview: item.preview,
      animationFile: item.animationFile,
      durationDays: catalogDays,
    });
    setSelectedDuration(isApiEntry ? durationKeyFromDays(catalogDays) : '7days');
    setShowBuyModal(true);
  }, [apiEntryIds, refetchLiveUser]);

  const openBuyThemeModal = useCallback((item: BroadcastTheme) => {
    const isApiTheme = apiThemeIds.has(item.id) || isApiCatalogId(item.id);
    if (isApiTheme) {
      void refetchLiveUser();
    }
    setBuyTarget({
      type: 'theme',
      id: item.id,
      name: item.name,
      price: item.price,
      colors: item.colors,
      preview: item.preview,
      imageUrl: item.imageUrl,
      durationDays: isApiTheme ? 7 : undefined,
    });
    setSelectedDuration(isApiTheme ? '7days' : '7days');
    setShowBuyModal(true);
  }, [apiThemeIds, refetchLiveUser]);

  const handleConfirmBuy = useCallback(async () => {
    if (!buyTarget) return;
    const durOption = DURATION_OPTIONS.find(d => d.key === selectedDuration);
    if (!durOption) return;
    const isApiFrame = buyTarget.type === 'frame' && apiFrameIds.has(buyTarget.id);
    const isApiEntry = buyTarget.type === 'effect' && isBackendEntryId(buyTarget.id, apiEntryIds);
    const isApiTheme = buyTarget.type === 'theme' && (apiThemeIds.has(buyTarget.id) || isApiCatalogId(buyTarget.id));
    const isApiCatalogItem = isApiFrame || isApiEntry || isApiTheme;
    const purchaseDays = isApiCatalogItem ? (buyTarget.durationDays ?? durOption.days) : durOption.days;
    const finalPrice = isApiCatalogItem ? buyTarget.price : getDurationPrice(buyTarget.price, durOption);
    const expiresAt = Date.now() + purchaseDays * 24 * 60 * 60 * 1000;

    let availableCoins = userCoins;
    if (isApiCatalogItem && isBackendAuthed) {
      try {
        const me = await getCurrentUser();
        availableCoins = me.coins;
        await updateLocalUser({ coins: me.coins });
      } catch {
        // Fall back to cached balance below.
      }
    }

    if (buyTarget.type === 'frame' && isApiFrame) {
      if (!isBackendAuthed) {
        Alert.alert('Sign in required', 'Please log in with your account to purchase frames using coins.');
        return;
      }

      if (availableCoins < finalPrice) {
        Alert.alert(
          'Not enough coins',
          `You need ${finalPrice.toLocaleString()} coins. Your balance: ${availableCoins.toLocaleString()}.`,
        );
        return;
      }
      try {
        setBuying(true);
        const result = await purchaseFrame({
          frameId: buyTarget.id,
          durationDays: purchaseDays,
        });
        await updateLocalUser({ coins: result.coins });
        void refetchLiveUser();
        setFrameOverrides(prev => ({
          ...prev,
          [buyTarget.id]: {
            ...(prev[buyTarget.id] ?? {}),
            isOwned: true,
            purchasedDuration: selectedDuration,
            expiresAt: new Date(result.expiresAt).getTime(),
          },
        }));
        setShowBuyModal(false);
        setBuyTarget(null);
      } catch (err) {
        void refetchLiveUser();
        Alert.alert('Purchase failed', err instanceof Error ? err.message : 'Could not purchase frame');
      } finally {
        setBuying(false);
      }
      return;
    }

    if (buyTarget.type === 'effect' && isApiEntry) {
      if (!isBackendAuthed) {
        Alert.alert('Sign in required', 'Please log in with your account to purchase entries using coins.');
        return;
      }

      if (availableCoins < finalPrice) {
        Alert.alert(
          'Not enough coins',
          `You need ${finalPrice.toLocaleString()} coins. Your balance: ${availableCoins.toLocaleString()}.`,
        );
        return;
      }
      try {
        setBuying(true);
        const result = await purchaseEntry({
          entryId: buyTarget.id,
          durationDays: resolveEntryPurchaseDays(buyTarget.durationDays),
        });
        const ownedOnServer = result.ownedEntries?.some(
          owned => normalizeEntryId(owned.entryId) === normalizeEntryId(buyTarget.id),
        );
        if (!ownedOnServer) {
          throw new Error('Purchase completed but entry was not added to your account');
        }
        const purchasedExpiresAt = result.expiresAt
          ? new Date(result.expiresAt).getTime()
          : expiresAt;
        await updateLocalUser({
          coins: result.coins,
          entryEffectUrl: result.entryEffectUrl ?? '',
          equippedEntryId: result.equippedEntryId ?? undefined,
        });
        setEffectOverrides(prev => ({
          ...prev,
          [buyTarget.id]: {
            ...(prev[buyTarget.id] ?? {}),
            isOwned: true,
            isEquipped: false,
            purchasedDuration: selectedDuration,
            expiresAt: purchasedExpiresAt,
          },
        }));
        setShowBuyModal(false);
        setBuyTarget(null);
        void refetchLiveUser();
      } catch (err) {
        void refetchLiveUser();
        Alert.alert('Purchase failed', err instanceof Error ? err.message : 'Could not purchase entry');
      } finally {
        setBuying(false);
      }
      return;
    }

    if (buyTarget.type === 'theme' && isApiTheme) {
      if (!isBackendAuthed) {
        Alert.alert('Sign in required', 'Please log in with your account to purchase themes using coins.');
        return;
      }

      if (availableCoins < finalPrice) {
        Alert.alert(
          'Not enough coins',
          `You need ${finalPrice.toLocaleString()} coins. Your balance: ${availableCoins.toLocaleString()}.`,
        );
        return;
      }
      try {
        setBuying(true);
        const result = await purchaseTheme({
          themeId: buyTarget.id,
          durationDays: purchaseDays,
        });
        setThemeOverrides(prev => ({
          ...prev,
          [buyTarget.id]: {
            ...(prev[buyTarget.id] ?? {}),
            isOwned: true,
            purchasedDuration: selectedDuration,
            expiresAt: new Date(result.expiresAt).getTime(),
          },
        }));
        await updateLocalUser({ coins: result.coins });
        void refetchLiveUser();
        setShowBuyModal(false);
        setBuyTarget(null);
      } catch (err) {
        void refetchLiveUser();
        Alert.alert('Purchase failed', err instanceof Error ? err.message : 'Could not purchase theme');
      } finally {
        setBuying(false);
      }
      return;
    }

    if (buyTarget.type === 'frame') {
      setFrameOverrides(prev => ({
        ...prev,
        [buyTarget.id]: { ...(prev[buyTarget.id] ?? {}), isOwned: true, purchasedDuration: selectedDuration, expiresAt },
      }));
    } else if (buyTarget.type === 'effect') {
      if (isApiCatalogId(buyTarget.id)) {
        Alert.alert(
          'Sign in required',
          'Please log in and purchase this entry with coins before applying it.',
        );
        return;
      }
      setEffectOverrides(prev => ({
        ...prev,
        [buyTarget.id]: { ...(prev[buyTarget.id] ?? {}), isOwned: true, purchasedDuration: selectedDuration, expiresAt },
      }));
    } else if (buyTarget.type === 'theme') {
      if (apiThemeIds.has(buyTarget.id) || isApiCatalogId(buyTarget.id)) {
        Alert.alert(
          'Sign in required',
          'Please log in and purchase this theme with coins before applying it.',
        );
        return;
      }
      setThemeOverrides(prev => ({
        ...prev,
        [buyTarget.id]: { ...(prev[buyTarget.id] ?? {}), isOwned: true, purchasedDuration: selectedDuration, expiresAt },
      }));
    }
    setShowBuyModal(false);
    setBuyTarget(null);
  }, [buyTarget, selectedDuration, apiFrameIds, apiEntryIds, apiThemeIds, isBackendAuthed, userCoins, updateLocalUser, refetchLiveUser]);

  const handleEquipEffect = useCallback(async (id: string) => {
    const effect = effects.find(e => e.id === id);
    if (!effect) return;
    const isCurrentlyEquipped = effects.find(e => e.isEquipped)?.id === id;

    if (isBackendEntryId(id, apiEntryIds) && isBackendAuthed) {
      if (!isCurrentlyEquipped && !effect.isOwned) {
        Alert.alert('Purchase required', 'Buy this entry before equipping it.');
        openBuyEffectModal(effect);
        return;
      }
      try {
        const result = await equipEntryOnProfile(isCurrentlyEquipped ? null : id);
        setEffectOverrides(prev => {
          const next: Record<string, Partial<EntryEffect>> = {};
          effects.forEach(e => {
            next[e.id] = {
              ...(prev[e.id] ?? {}),
              isEquipped: !isCurrentlyEquipped && e.id === id,
            };
          });
          return next;
        });
        if (isCurrentlyEquipped) {
          await updateLocalUser({ entryEffectUrl: '', equippedEntryId: undefined });
        } else {
          setEffectOverrides(prev => ({
            ...prev,
            [id]: {
              ...(prev[id] ?? {}),
              isOwned: prev[id]?.isOwned ?? Boolean(result.expiresAt),
              isEquipped: true,
              expiresAt: result.expiresAt
                ? new Date(result.expiresAt).getTime()
                : prev[id]?.expiresAt ?? effect.expiresAt,
            },
          }));
          await updateLocalUser({
            entryEffectUrl: result.entryEffectUrl || '',
            equippedEntryId: result.equippedEntryId ?? id,
          });
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : '';
        if (message.toLowerCase().includes('not owned')) {
          setEffectOverrides(prev => ({
            ...prev,
            [id]: { ...(prev[id] ?? {}), isOwned: false, isEquipped: false, expiresAt: undefined },
          }));
          Alert.alert('Purchase required', 'Buy this entry before equipping it.');
          openBuyEffectModal(effect);
          return;
        }
        await syncOwnedEntries(apiEntries.map(e => e.id));
        Alert.alert('Equip failed', message || 'Could not equip entry');
      }
      return;
    }

    setEffectOverrides(prev => {
      const currentlyEquipped = effects.find(e => e.id === id)?.isEquipped ?? false;
      const next: Record<string, Partial<EntryEffect>> = {};
      effects.forEach(e => {
        next[e.id] = { ...(prev[e.id] ?? {}), isEquipped: e.id === id ? !currentlyEquipped : false };
      });
      return next;
    });
  }, [effects, apiEntryIds, apiEntries, isBackendAuthed, updateLocalUser, syncOwnedEntries, openBuyEffectModal]);

  const handleEquipTheme = useCallback(async (id: string) => {
    const theme = themes.find(t => t.id === id);
    if (!theme) return;
    const isCurrentlyEquipped = theme.isEquipped ?? false;

    if ((apiThemeIds.has(id) || isApiCatalogId(id)) && isBackendAuthed) {
      if (!isCurrentlyEquipped && !theme.isOwned) {
        Alert.alert('Purchase required', 'Buy this theme before applying it.');
        openBuyThemeModal(theme);
        return;
      }
      try {
        const result = await equipThemeOnProfile(isCurrentlyEquipped ? null : id);
        setThemeOverrides(prev => {
          const next: Record<string, Partial<BroadcastTheme>> = { ...prev };
          themes.forEach(t => {
            next[t.id] = {
              ...(prev[t.id] ?? {}),
              isEquipped: !isCurrentlyEquipped && t.id === id,
            };
          });
          return next;
        });
        await updateLocalUser({
          themeUrl: isCurrentlyEquipped ? '' : result.themeUrl,
          equippedThemeId: isCurrentlyEquipped ? undefined : result.equippedThemeId ?? undefined,
        });
        const resolvedUrl = isCurrentlyEquipped
          ? ''
          : resolveEquippedThemeImageUrl({
              themeUrl: result.themeUrl,
              equippedThemeId: result.equippedThemeId,
              ownedItems: result.theme
                ? [{ themeId: result.equippedThemeId ?? id, expiresAt: result.expiresAt ?? '', theme: result.theme }]
                : [],
            });
        await setEquippedThemeUrl(resolvedUrl);
      } catch (err) {
        Alert.alert('Equip failed', err instanceof Error ? err.message : 'Could not equip theme');
      }
      return;
    }

    setThemeOverrides(prev => {
      const next: Record<string, Partial<BroadcastTheme>> = { ...prev };
      themes.forEach(t => {
        if (t.id === id) {
          next[t.id] = { ...(next[t.id] ?? {}), isEquipped: !isCurrentlyEquipped };
        } else if (t.isEquipped) {
          next[t.id] = { ...(next[t.id] ?? {}), isEquipped: false };
        }
      });
      return next;
    });
  }, [themes, apiThemeIds, isBackendAuthed, updateLocalUser, openBuyThemeModal]);

  const selected = vipPackages.find(v => v.id === selectedVip);

  const currentDurationOption = useMemo(() =>
    DURATION_OPTIONS.find(d => d.key === selectedDuration) ?? DURATION_OPTIONS[1],
    [selectedDuration]
  );

  const getGradient = (color: string): readonly [string, string] => {
    switch (color) {
      case '#C0C0C0': return ['#C0C0C0', '#8E8E93'] as const;
      case '#FFD700': return ['#FFD700', '#FF9500'] as const;
      case '#00D4FF': return ['#00D4FF', '#0A84FF'] as const;
      case '#FF2D55': return ['#FF2D55', '#7B61FF'] as const;
      case '#A594FF': return ['#A594FF', '#FF2D55'] as const;
      default: return ['#7B61FF', '#A594FF'] as const;
    }
  };

  const getIcon = (level: number) => {
    switch (level) {
      case 1: return Shield;
      case 2: return Star;
      case 3: return Sparkles;
      case 4: return Crown;
      case 5: return Gem;
      default: return Star;
    }
  };

  const tabWidth = (width - 32) / 4;
  const translateX = tabIndicatorAnim.interpolate({
    inputRange: [0, 1, 2, 3],
    outputRange: [0, tabWidth, tabWidth * 2, tabWidth * 3],
  });

  const renderFrameItem = useCallback(({ item }: { item: AvatarFrame }) => {
    const isSelected = selectedFrame === item.id;
    const expiryText = item.isOwned && item.expiresAt ? formatExpiry(item.expiresAt) : '';
    const isExpired = item.isOwned && item.expiresAt && item.expiresAt < Date.now();
    return (
      <TouchableOpacity
        style={[styles.storeItem, isSelected && styles.storeItemSelected]}
        onPress={() => setSelectedFrame(isSelected ? null : item.id)}
        activeOpacity={0.8}
      >
        <LinearGradient
          colors={[...RARITY_BG[item.rarity]]}
          style={styles.storeItemGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.storeItemTop}>
            <View style={[styles.rarityDot, { backgroundColor: RARITY_COLORS[item.rarity] }]} />
            <View style={styles.storeItemTopRight}>
              {item.isAnimated && (
                <View style={styles.animatedTag}>
                  <Zap size={8} color="#FFD700" />
                </View>
              )}
            </View>
          </View>

          <View style={[styles.framePreviewCircle, { borderColor: item.colors[0] }]}>
            <View style={[styles.framePreviewInner, { borderColor: item.colors[1] }]}>
              {frameHasSvga(item) ? (
                <FrameSvgaPreview frame={item} size={44} />
              ) : (
                <Text style={styles.framePreviewEmoji}>{item.preview}</Text>
              )}
            </View>
          </View>

          <Text style={styles.storeItemName} numberOfLines={1}>{item.name}</Text>
          {item.durationDays ? (
            <Text style={[styles.rarityLabel, { color: Colors.textMuted }]}>
              {item.durationDays} days
            </Text>
          ) : (
            <Text style={[styles.rarityLabel, { color: RARITY_COLORS[item.rarity] }]}>
              {item.rarity.charAt(0).toUpperCase() + item.rarity.slice(1)}
            </Text>
          )}

          {item.isOwned && !isExpired ? (
            <View style={styles.ownedSection}>
              {expiryText ? (
                <View style={styles.expiryRow}>
                  <Clock size={9} color="#FF9500" />
                  <Text style={styles.expiryText}>{expiryText}</Text>
                </View>
              ) : null}
              <TouchableOpacity
                style={[styles.actionBtn, item.isEquipped && styles.actionBtnEquipped]}
                onPress={() => handleEquipFrame(item.id)}
              >
                <Text style={[styles.actionBtnText, item.isEquipped && styles.actionBtnTextEquipped]}>
                  {item.isEquipped ? 'Equipped' : 'Equip'}
                </Text>
              </TouchableOpacity>
            </View>
          ) : isExpired ? (
            <View style={styles.ownedSection}>
              <View style={styles.expiredBadge}>
                <Text style={styles.expiredText}>Expired</Text>
              </View>
              <TouchableOpacity
                style={styles.renewBtn}
                onPress={() => openBuyFrameModal(item)}
              >
                <Text style={styles.renewBtnText}>Renew</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.buyItemBtn}
              onPress={() => openBuyFrameModal(item)}
            >
              <LinearGradient
                colors={[...item.colors]}
                style={styles.buyItemGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                {item.requiredVipLevel > 0 && (
                  <Lock size={10} color="#FFF" />
                )}
                <Text style={styles.buyItemText}>{item.price.toLocaleString()}</Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
        </LinearGradient>
      </TouchableOpacity>
    );
  }, [selectedFrame, handleEquipFrame, openBuyFrameModal]);

  const renderEffectItem = useCallback(({ item }: { item: EntryEffect }) => {
    const isSelected = selectedEffect === item.id;
    const expiryText = item.isOwned && item.expiresAt ? formatExpiry(item.expiresAt) : '';
    const isExpired = item.isOwned && item.expiresAt && item.expiresAt < Date.now();
    const canEquip = item.isOwned && !isExpired;
    return (
      <TouchableOpacity
        style={[styles.storeItem, isSelected && styles.storeItemSelected]}
        onPress={() => setSelectedEffect(isSelected ? null : item.id)}
        activeOpacity={0.8}
      >
        <LinearGradient
          colors={[...RARITY_BG[item.rarity]]}
          style={styles.storeItemGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.storeItemTop}>
            <View style={[styles.rarityDot, { backgroundColor: RARITY_COLORS[item.rarity] }]} />
            <View style={styles.storeItemTopRight}>
              {item.isAnimated && (
                <View style={styles.animatedTag}>
                  <Zap size={8} color="#FFD700" />
                </View>
              )}
            </View>
          </View>

          <View style={[styles.effectPreviewBox, { borderColor: item.colors[0] }]}>
            <LinearGradient
              colors={[item.colors[0] + '30', item.colors[1] + '10']}
              style={styles.effectPreviewInner}
            >
              {frameHasSvga(item) ? (
                <FrameSvgaPreview frame={item} size={72} />
              ) : (
                <Text style={styles.effectPreviewEmoji}>{item.preview}</Text>
              )}
            </LinearGradient>
          </View>

          <Text style={styles.storeItemName} numberOfLines={1}>{item.name}</Text>
          {item.durationDays ? (
            <Text style={[styles.rarityLabel, { color: Colors.textMuted }]}>
              {item.durationDays} days
            </Text>
          ) : (
            <Text style={[styles.rarityLabel, { color: RARITY_COLORS[item.rarity] }]}>
              {item.rarity.charAt(0).toUpperCase() + item.rarity.slice(1)}
            </Text>
          )}

          {canEquip ? (
            <View style={styles.ownedSection}>
              {expiryText ? (
                <View style={styles.expiryRow}>
                  <Clock size={9} color="#FF9500" />
                  <Text style={styles.expiryText}>{expiryText}</Text>
                </View>
              ) : null}
              <TouchableOpacity
                style={[styles.actionBtn, item.isEquipped && styles.actionBtnEquipped]}
                onPress={() => handleEquipEffect(item.id)}
              >
                <Text style={[styles.actionBtnText, item.isEquipped && styles.actionBtnTextEquipped]}>
                  {item.isEquipped ? 'Equipped' : 'Equip'}
                </Text>
              </TouchableOpacity>
            </View>
          ) : isExpired ? (
            <View style={styles.ownedSection}>
              <View style={styles.expiredBadge}>
                <Text style={styles.expiredText}>Expired</Text>
              </View>
              <TouchableOpacity
                style={styles.renewBtn}
                onPress={() => openBuyEffectModal(item)}
              >
                <Text style={styles.renewBtnText}>Renew</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.buyItemBtn}
              onPress={() => openBuyEffectModal(item)}
            >
              <LinearGradient
                colors={[...item.colors]}
                style={styles.buyItemGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                {item.requiredVipLevel > 0 && (
                  <Lock size={10} color="#FFF" />
                )}
                <Text style={styles.buyItemText}>{item.price.toLocaleString()}</Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
        </LinearGradient>
      </TouchableOpacity>
    );
  }, [selectedEffect, handleEquipEffect, openBuyEffectModal]);

  const renderThemeItem = useCallback(({ item }: { item: BroadcastTheme }) => {
    const isSelected = selectedTheme === item.id;
    const expiryText = item.isOwned && item.expiresAt ? formatExpiry(item.expiresAt) : '';
    const isExpired = item.isOwned && item.expiresAt && item.expiresAt < Date.now();
    return (
      <TouchableOpacity
        style={[styles.storeItem, isSelected && styles.storeItemSelected]}
        onPress={() => setSelectedTheme(isSelected ? null : item.id)}
        activeOpacity={0.8}
      >
        <LinearGradient
          colors={[...RARITY_BG[item.rarity]]}
          style={styles.storeItemGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.storeItemTop}>
            <View style={[styles.rarityDot, { backgroundColor: RARITY_COLORS[item.rarity] }]} />
          </View>

          <View style={[styles.themePreviewBox, { borderColor: item.colors[0] }]}>
            {item.imageUrl ? (
              <Image source={{ uri: item.imageUrl }} style={styles.themePreviewImage} resizeMode="cover" />
            ) : (
              <LinearGradient
                colors={[...item.gradientColors]}
                style={styles.themePreviewInner}
                start={{ x: 0, y: 0 }}
                end={{ x: 0.5, y: 1 }}
              >
                <Text style={styles.themePreviewEmoji}>{item.preview}</Text>
              </LinearGradient>
            )}
          </View>

          <Text style={styles.storeItemName} numberOfLines={1}>{item.name}</Text>

          {item.isOwned && !isExpired ? (
            <View style={styles.ownedSection}>
              {expiryText ? (
                <View style={styles.expiryRow}>
                  <Clock size={9} color="#FF9500" />
                  <Text style={styles.expiryText}>{expiryText}</Text>
                </View>
              ) : null}
              <TouchableOpacity
                style={[styles.actionBtn, item.isEquipped && styles.actionBtnEquipped]}
                onPress={() => handleEquipTheme(item.id)}
              >
                <Text style={[styles.actionBtnText, item.isEquipped && styles.actionBtnTextEquipped]}>
                  {item.isEquipped ? 'Active' : 'Apply'}
                </Text>
              </TouchableOpacity>
            </View>
          ) : isExpired ? (
            <View style={styles.ownedSection}>
              <View style={styles.expiredBadge}>
                <Text style={styles.expiredText}>Expired</Text>
              </View>
              <TouchableOpacity
                style={styles.renewBtn}
                onPress={() => openBuyThemeModal(item)}
              >
                <Text style={styles.renewBtnText}>Renew</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.buyItemBtn}
              onPress={() => openBuyThemeModal(item)}
            >
              <LinearGradient
                colors={[...item.colors]}
                style={styles.buyItemGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                {item.requiredVipLevel > 0 && (
                  <Lock size={10} color="#FFF" />
                )}
                <Text style={styles.buyItemText}>{item.price.toLocaleString()}</Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
        </LinearGradient>
      </TouchableOpacity>
    );
  }, [selectedTheme, handleEquipTheme, openBuyThemeModal]);

  const renderVipContent = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
      <View style={styles.vipCards}>
        {vipPackages.map(vip => {
          const IconComponent = getIcon(vip.level);
          const isSelected = selectedVip === vip.id;
          return (
            <TouchableOpacity
              key={vip.id}
              style={[styles.vipCard, isSelected && styles.vipCardSelected]}
              onPress={() => handleSelectVip(vip.id)}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={isSelected ? [...getGradient(vip.color)] : ['#1B1B32', '#141428']}
                style={styles.vipCardGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                <IconComponent size={28} color={isSelected ? '#FFF' : vip.color} />
                <Text style={[styles.vipCardName, isSelected && styles.vipCardNameSelected]}>
                  {vip.name}
                </Text>
                <Text style={[styles.vipCardPrice, isSelected && styles.vipCardPriceSelected]}>
                  {vip.price.toLocaleString()} coins
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          );
        })}
      </View>

      {selected && (
        <Animated.View style={[styles.detailsCard, { transform: [{ scale: scaleAnim }] }]}>
          <LinearGradient
            colors={[...getGradient(selected.color), '#0B0B1A']}
            style={styles.detailsGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
          >
            <View style={styles.detailsHeader}>
              <View style={styles.detailsIconWrap}>
                {React.createElement(getIcon(selected.level), { size: 32, color: '#FFF' })}
              </View>
              <Text style={styles.detailsTitle}>{selected.name}</Text>
              <Text style={styles.detailsDuration}>{selected.duration}</Text>
            </View>

            <Text style={styles.perksTitle}>Exclusive Perks</Text>
            <View style={styles.perksList}>
              {selected.perks.map((perk, idx) => (
                <View key={idx} style={styles.perkRow}>
                  <Check size={16} color="#34C759" />
                  <Text style={styles.perkText}>{perk}</Text>
                </View>
              ))}
            </View>

            <View style={styles.previewSection}>
              <Text style={styles.previewTitle}>Preview</Text>
              <View style={styles.previewRow}>
                <View style={styles.previewItem}>
                  <Frame size={20} color={selected.color} />
                  <Text style={styles.previewLabel}>Frame</Text>
                </View>
                <View style={styles.previewItem}>
                  <Zap size={20} color={selected.color} />
                  <Text style={styles.previewLabel}>Entry</Text>
                </View>
                <View style={styles.previewItem}>
                  <UserCircle size={20} color={selected.color} />
                  <Text style={styles.previewLabel}>Badge</Text>
                </View>
              </View>
            </View>
          </LinearGradient>
        </Animated.View>
      )}

      <TouchableOpacity style={styles.buyBtn} activeOpacity={0.85}>
        <LinearGradient
          colors={selected ? [...getGradient(selected.color)] : ['#FF2D55', '#FF6B8A']}
          style={styles.buyGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
        >
          <Text style={styles.buyText}>
            Activate for {selected?.price.toLocaleString()} Coins
          </Text>
        </LinearGradient>
      </TouchableOpacity>

      <Text style={styles.disclaimer}>
        VIP benefits are valid for the duration period. Coins will be deducted from your wallet balance.
      </Text>
    </ScrollView>
  );

  const renderFramesContent = () => {
    const equippedFrameItem = frames.find(f => f.isEquipped);
    return (
      <View style={styles.storeContent}>
        {framesLoading && frames.length === 0 ? (
          <View style={styles.framesLoadingWrap}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.framesLoadingText}>Loading frames...</Text>
          </View>
        ) : null}
        {framesError && apiFrames.length === 0 ? (
          <View style={styles.framesErrorWrap}>
            <Text style={styles.framesErrorText}>{framesError}</Text>
            <TouchableOpacity style={styles.framesRetryBtn} onPress={() => void loadApiFrames()}>
              <Text style={styles.framesRetryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : null}
        {equippedFrameItem && (
          <View style={styles.equippedBanner}>
            <LinearGradient
              colors={[...equippedFrameItem.colors]}
              style={styles.equippedBannerGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <View style={styles.equippedBannerLeft}>
                <View style={styles.equippedMiniFrame}>
                  {frameHasSvga(equippedFrameItem) ? (
                    <FrameSvgaPreview frame={equippedFrameItem} size={28} />
                  ) : (
                    <Text style={styles.equippedMiniEmoji}>{equippedFrameItem.preview}</Text>
                  )}
                </View>
                <View>
                  <Text style={styles.equippedBannerLabel}>Currently Equipped</Text>
                  <Text style={styles.equippedBannerName}>{equippedFrameItem.name}</Text>
                  {equippedFrameItem.expiresAt && (
                    <View style={styles.equippedExpiryRow}>
                      <Clock size={10} color="rgba(255,255,255,0.8)" />
                      <Text style={styles.equippedExpiryText}>{formatExpiry(equippedFrameItem.expiresAt)}</Text>
                    </View>
                  )}
                </View>
              </View>
              <CircleDot size={18} color="#FFF" />
            </LinearGradient>
          </View>
        )}
        <FlatList
          key="frames-grid"
          data={frames}
          renderItem={renderFrameItem}
          keyExtractor={item => item.id}
          numColumns={2}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={styles.gridContent}
          showsVerticalScrollIndicator={false}
        />
      </View>
    );
  };

  const renderEffectsContent = () => {
    const equippedEffect = effects.find(e => e.isEquipped);
    return (
      <View style={styles.storeContent}>
        {entriesLoading && effects.length === 0 ? (
          <View style={styles.framesLoadingWrap}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.framesLoadingText}>Loading entries...</Text>
          </View>
        ) : null}
        {entriesError && apiEntries.length === 0 ? (
          <View style={styles.framesErrorWrap}>
            <Text style={styles.framesErrorText}>{entriesError}</Text>
            <TouchableOpacity style={styles.framesRetryBtn} onPress={() => void loadApiEntries()}>
              <Text style={styles.framesRetryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : null}
        {equippedEffect && (
          <View style={styles.equippedBanner}>
            <LinearGradient
              colors={[...equippedEffect.colors]}
              style={styles.equippedBannerGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <View style={styles.equippedBannerLeft}>
                <View style={styles.equippedMiniFrame}>
                  {frameHasSvga(equippedEffect) ? (
                    <FrameSvgaPreview frame={equippedEffect} size={28} />
                  ) : (
                    <Text style={styles.equippedMiniEmoji}>{equippedEffect.preview}</Text>
                  )}
                </View>
                <View>
                  <Text style={styles.equippedBannerLabel}>Currently Equipped</Text>
                  <Text style={styles.equippedBannerName}>{equippedEffect.name}</Text>
                  {equippedEffect.expiresAt && (
                    <View style={styles.equippedExpiryRow}>
                      <Clock size={10} color="rgba(255,255,255,0.8)" />
                      <Text style={styles.equippedExpiryText}>{formatExpiry(equippedEffect.expiresAt)}</Text>
                    </View>
                  )}
                </View>
              </View>
              <Zap size={18} color="#FFF" />
            </LinearGradient>
          </View>
        )}
        <FlatList
          key="effects-grid"
          data={effects}
          extraData={effectOverrides}
          renderItem={renderEffectItem}
          keyExtractor={item => item.id}
          numColumns={2}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={styles.gridContent}
          showsVerticalScrollIndicator={false}
        />
      </View>
    );
  };

  const renderThemesContent = () => {
    const equippedTheme = themes.find(t => t.isEquipped);
    return (
      <View style={styles.storeContent}>
        {themesLoading && themes.length === 0 ? (
          <View style={styles.framesLoadingWrap}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.framesLoadingText}>Loading themes...</Text>
          </View>
        ) : null}
        {themesError && apiThemes.length === 0 ? (
          <View style={styles.framesErrorWrap}>
            <Text style={styles.framesErrorText}>{themesError}</Text>
            <TouchableOpacity style={styles.framesRetryBtn} onPress={() => void loadApiThemes()}>
              <Text style={styles.framesRetryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : null}
        {equippedTheme && (
          <View style={styles.equippedBanner}>
            <LinearGradient
              colors={[...equippedTheme.colors]}
              style={styles.equippedBannerGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <View style={styles.equippedBannerLeft}>
                <View style={styles.equippedMiniFrame}>
                  {equippedTheme.imageUrl ? (
                    <Image source={{ uri: equippedTheme.imageUrl }} style={styles.equippedThemeImage} resizeMode="cover" />
                  ) : (
                    <Text style={styles.equippedMiniEmoji}>{equippedTheme.preview}</Text>
                  )}
                </View>
                <View>
                  <Text style={styles.equippedBannerLabel}>Active Theme</Text>
                  <Text style={styles.equippedBannerName}>{equippedTheme.name}</Text>
                  {equippedTheme.expiresAt && (
                    <View style={styles.equippedExpiryRow}>
                      <Clock size={10} color="rgba(255,255,255,0.8)" />
                      <Text style={styles.equippedExpiryText}>{formatExpiry(equippedTheme.expiresAt)}</Text>
                    </View>
                  )}
                </View>
              </View>
              <Palette size={18} color="#FFF" />
            </LinearGradient>
          </View>
        )}
        <FlatList
          key="themes-grid"
          data={themes}
          extraData={themeOverrides}
          renderItem={renderThemeItem}
          keyExtractor={item => item.id}
          numColumns={2}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={styles.gridContent}
          showsVerticalScrollIndicator={false}
        />
      </View>
    );
  };

  const renderBuyModal = () => {
    if (!buyTarget) return null;
    const isApiFrame = buyTarget.type === 'frame' && apiFrameIds.has(buyTarget.id);
    const isApiEntry = buyTarget.type === 'effect' && isBackendEntryId(buyTarget.id, apiEntryIds);
    const isApiTheme = buyTarget.type === 'theme' && (apiThemeIds.has(buyTarget.id) || isApiCatalogId(buyTarget.id));
    const isApiCatalogItem = isApiFrame || isApiEntry || isApiTheme;
    const catalogDurationDays = isApiCatalogItem ? (buyTarget.durationDays ?? 7) : currentDurationOption.days;
    const catalogDurationOption = DURATION_OPTIONS.find(d => d.days === catalogDurationDays)
      ?? DURATION_OPTIONS.find(d => d.key === durationKeyFromDays(catalogDurationDays))
      ?? currentDurationOption;
    const finalPrice = isApiCatalogItem ? buyTarget.price : getDurationPrice(buyTarget.price, currentDurationOption);
    const isApiCatalogPurchase = isApiCatalogItem && isBackendAuthed;
    const displayCoins = liveUser?.coins ?? authUser?.coins ?? 0;
    const canAfford = !isApiCatalogPurchase || displayCoins >= finalPrice;
    return (
      <Modal
        visible={showBuyModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowBuyModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <LinearGradient
              colors={['#1E1E3A', '#141428']}
              style={styles.modalGradient}
            >
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Choose Duration</Text>
                <TouchableOpacity onPress={() => setShowBuyModal(false)} style={styles.modalCloseBtn}>
                  <X size={20} color="#FFF" />
                </TouchableOpacity>
              </View>

              <View style={styles.modalPreview}>
                <View style={[styles.modalPreviewCircle, { borderColor: buyTarget.colors[0] }]}>
                  {(buyTarget.type === 'frame' || buyTarget.type === 'effect') && buyTarget.animationFile && frameHasSvga({ animationFile: buyTarget.animationFile }) ? (
                    <FrameSvgaPreview frame={{ animationFile: buyTarget.animationFile }} size={64} />
                  ) : buyTarget.type === 'theme' && buyTarget.imageUrl ? (
                    <Image source={{ uri: buyTarget.imageUrl }} style={styles.modalThemeImage} resizeMode="cover" />
                  ) : (
                    <Text style={styles.modalPreviewEmoji}>{buyTarget.preview}</Text>
                  )}
                </View>
                <Text style={styles.modalItemName}>{buyTarget.name}</Text>
                <Text style={styles.modalItemType}>
                  {buyTarget.type === 'frame' ? 'Avatar Frame' : buyTarget.type === 'effect' ? 'Entry Effect' : 'Broadcast Theme'}
                </Text>
              </View>

              <View style={styles.durationOptions}>
                {isApiCatalogItem ? (
                  <View style={[styles.durationCard, styles.durationCardActive, styles.durationCardSingle]}>
                    <LinearGradient
                      colors={[...buyTarget.colors]}
                      style={styles.durationCardGradient}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                    >
                      <Calendar size={20} color="#FFF" />
                      <Text style={styles.durationLabel}>{catalogDurationOption.label}</Text>
                      <Text style={styles.durationPrice}>{buyTarget.price.toLocaleString()}</Text>
                      <Text style={styles.durationCoins}>coins</Text>
                      <View style={styles.durationCheck}>
                        <Check size={14} color="#FFF" />
                      </View>
                    </LinearGradient>
                  </View>
                ) : DURATION_OPTIONS.map((option) => {
                  const isActive = selectedDuration === option.key;
                  const price = getDurationPrice(buyTarget.price, option);
                  const isBestValue = option.key === '30days';
                  return (
                    <TouchableOpacity
                      key={option.key}
                      style={[styles.durationCard, isActive && styles.durationCardActive]}
                      onPress={() => setSelectedDuration(option.key)}
                      activeOpacity={0.8}
                    >
                      {isActive ? (
                        <LinearGradient
                          colors={[...buyTarget.colors]}
                          style={styles.durationCardGradient}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                        >
                          {isBestValue && (
                            <View style={styles.bestValueTag}>
                              <Text style={styles.bestValueText}>BEST</Text>
                            </View>
                          )}
                          <Calendar size={20} color="#FFF" />
                          <Text style={styles.durationLabel}>{option.label}</Text>
                          <Text style={styles.durationPrice}>{price.toLocaleString()}</Text>
                          <Text style={styles.durationCoins}>coins</Text>
                          <View style={styles.durationCheck}>
                            <Check size={14} color="#FFF" />
                          </View>
                        </LinearGradient>
                      ) : (
                        <View style={styles.durationCardInner}>
                          {isBestValue && (
                            <View style={[styles.bestValueTag, styles.bestValueTagInactive]}>
                              <Text style={styles.bestValueTextInactive}>BEST</Text>
                            </View>
                          )}
                          <Calendar size={20} color={Colors.textMuted} />
                          <Text style={styles.durationLabelInactive}>{option.label}</Text>
                          <Text style={styles.durationPriceInactive}>{price.toLocaleString()}</Text>
                          <Text style={styles.durationCoinsInactive}>coins</Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.modalSummary}>
                {isApiCatalogItem ? (
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Your balance</Text>
                    <Text style={[styles.summaryValue, !canAfford && isBackendAuthed && styles.summaryValueError]}>
                      {isBackendAuthed
                        ? `${displayCoins.toLocaleString()} coins`
                        : 'Sign in to use coins'}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Duration</Text>
                  <Text style={styles.summaryValue}>
                    {isApiCatalogItem ? catalogDurationOption.label : currentDurationOption.label}
                  </Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Expires on</Text>
                  <Text style={styles.summaryValue}>
                    {new Date(Date.now() + catalogDurationDays * 86400000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </Text>
                </View>
                <View style={[styles.summaryRow, styles.summaryRowTotal]}>
                  <Text style={styles.summaryTotalLabel}>Total</Text>
                  <Text style={styles.summaryTotalValue}>{finalPrice.toLocaleString()} coins</Text>
                </View>
              </View>

              <TouchableOpacity
                style={[styles.confirmBuyBtn, ((!canAfford && isApiCatalogPurchase) || buying) && styles.confirmBuyBtnDisabled]}
                onPress={() => { void handleConfirmBuy(); }}
                disabled={(isApiCatalogPurchase && !canAfford) || buying}
                activeOpacity={0.85}
              >
                <LinearGradient
                  colors={canAfford || !isApiCatalogPurchase ? [...buyTarget.colors] : ['#5C5C78', '#3A3A4A']}
                  style={styles.confirmBuyGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                >
                  <Text style={styles.confirmBuyText}>
                    {buying
                      ? 'Processing...'
                      : !isBackendAuthed && isApiCatalogItem
                        ? 'Sign in to buy'
                        : canAfford || !isApiCatalogPurchase
                          ? `Buy for ${finalPrice.toLocaleString()} Coins`
                          : 'Not enough coins'}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            </LinearGradient>
          </View>
        </View>
      </Modal>
    );
  };

  return (
    <FeatureGate featureId="vip_store" featureName="VIP Store">
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      <LinearGradient
        colors={['#1A0A30', '#0D0D2B', '#0B0B1A']}
        style={[styles.header, { paddingTop: insets.top }]}
      >
        <View style={styles.headerRow}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <ArrowLeft size={22} color="#FFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Store</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.tabBar}>
          <Animated.View
            style={[
              styles.tabIndicator,
              { width: tabWidth, transform: [{ translateX }] },
            ]}
          >
            <LinearGradient
              colors={['#FF2D55', '#FF6B8A']}
              style={styles.tabIndicatorGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            />
          </Animated.View>
          <TouchableOpacity
            style={styles.tabBtn}
            onPress={() => handleTabChange('vip')}
          >
            <Crown size={14} color={activeTab === 'vip' ? '#FFF' : Colors.textMuted} />
            <Text style={[styles.tabText, activeTab === 'vip' && styles.tabTextActive]}>
              VIP
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.tabBtn}
            onPress={() => handleTabChange('frames')}
          >
            <Frame size={14} color={activeTab === 'frames' ? '#FFF' : Colors.textMuted} />
            <Text style={[styles.tabText, activeTab === 'frames' && styles.tabTextActive]}>
              Frames
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.tabBtn}
            onPress={() => handleTabChange('effects')}
          >
            <Zap size={14} color={activeTab === 'effects' ? '#FFF' : Colors.textMuted} />
            <Text style={[styles.tabText, activeTab === 'effects' && styles.tabTextActive]}>
              Entries
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.tabBtn}
            onPress={() => handleTabChange('themes')}
          >
            <Palette size={14} color={activeTab === 'themes' ? '#FFF' : Colors.textMuted} />
            <Text style={[styles.tabText, activeTab === 'themes' && styles.tabTextActive]}>
              Themes
            </Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {activeTab === 'vip' && renderVipContent()}
      {activeTab === 'frames' && renderFramesContent()}
      {activeTab === 'effects' && renderEffectsContent()}
      {activeTab === 'themes' && renderThemesContent()}

      {renderBuyModal()}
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
    paddingBottom: 0,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  tabBar: {
    flexDirection: 'row',
    marginHorizontal: 16,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 14,
    padding: 3,
    marginBottom: 8,
    position: 'relative' as const,
  },
  tabIndicator: {
    position: 'absolute' as const,
    top: 3,
    left: 3,
    bottom: 3,
    borderRadius: 11,
    overflow: 'hidden' as const,
  },
  tabIndicatorGradient: {
    flex: 1,
    borderRadius: 11,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    gap: 5,
    zIndex: 1,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600' as const,
    color: Colors.textMuted,
  },
  tabTextActive: {
    color: '#FFF',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  vipCards: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
    marginBottom: 20,
  },
  vipCard: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: Colors.darkBorder,
  },
  vipCardSelected: {
    borderColor: 'transparent',
  },
  vipCardGradient: {
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 4,
    gap: 4,
  },
  vipCardName: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: '700' as const,
    textAlign: 'center' as const,
  },
  vipCardNameSelected: {
    color: '#FFF',
  },
  vipCardPrice: {
    color: Colors.textMuted,
    fontSize: 9,
    fontWeight: '500' as const,
  },
  vipCardPriceSelected: {
    color: 'rgba(255,255,255,0.8)',
  },
  detailsCard: {
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 20,
  },
  detailsGradient: {
    padding: 24,
  },
  detailsHeader: {
    alignItems: 'center',
    gap: 6,
    marginBottom: 20,
  },
  detailsIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  detailsTitle: {
    fontSize: 22,
    fontWeight: '800' as const,
    color: '#FFF',
  },
  detailsDuration: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 13,
  },
  perksTitle: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700' as const,
    marginBottom: 12,
  },
  perksList: {
    gap: 10,
    marginBottom: 20,
  },
  perkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  perkText: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 14,
  },
  previewSection: {
    marginTop: 4,
  },
  previewTitle: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 13,
    fontWeight: '600' as const,
    marginBottom: 10,
  },
  previewRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  previewItem: {
    alignItems: 'center',
    gap: 6,
  },
  previewLabel: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 11,
  },
  buyBtn: {
    borderRadius: 24,
    overflow: 'hidden',
    marginBottom: 12,
  },
  buyGradient: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  buyText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '800' as const,
  },
  disclaimer: {
    color: Colors.textMuted,
    fontSize: 11,
    textAlign: 'center' as const,
    lineHeight: 16,
  },
  storeContent: {
    flex: 1,
  },
  equippedBanner: {
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 14,
    overflow: 'hidden',
  },
  equippedBannerGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  equippedBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  equippedMiniFrame: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  equippedMiniEmoji: {
    fontSize: 18,
  },
  equippedThemeImage: {
    width: 36,
    height: 36,
  },
  equippedBannerLabel: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 10,
    fontWeight: '500' as const,
  },
  equippedBannerName: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700' as const,
  },
  equippedExpiryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  equippedExpiryText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 10,
    fontWeight: '500' as const,
  },
  gridContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 40,
    gap: 10,
  },
  gridRow: {
    gap: 10,
  },
  storeItem: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  storeItemSelected: {
    borderColor: 'rgba(255,255,255,0.2)',
  },
  storeItemGradient: {
    padding: 12,
    alignItems: 'center',
    gap: 4,
    minHeight: 200,
  },
  storeItemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
  },
  storeItemTopRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  rarityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  animatedTag: {
    backgroundColor: 'rgba(255,215,0,0.15)',
    borderRadius: 6,
    padding: 3,
  },
  framePreviewCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 4,
  },
  framePreviewInner: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  framePreviewEmoji: {
    fontSize: 22,
  },
  framesLoadingWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    gap: 10,
  },
  framesLoadingText: {
    color: Colors.textMuted,
    fontSize: 13,
  },
  framesErrorWrap: {
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    gap: 10,
  },
  framesErrorText: {
    color: '#FF6B6B',
    fontSize: 13,
    textAlign: 'center',
  },
  framesRetryBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(123,97,255,0.2)',
  },
  framesRetryText: {
    color: Colors.primary,
    fontSize: 13,
    fontWeight: '600' as const,
  },
  effectPreviewBox: {
    width: 80,
    height: 80,
    borderRadius: 16,
    borderWidth: 2,
    overflow: 'hidden',
    marginVertical: 4,
  },
  effectPreviewInner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  effectPreviewEmoji: {
    fontSize: 34,
  },
  themePreviewBox: {
    width: 64,
    height: 48,
    borderRadius: 12,
    borderWidth: 2,
    overflow: 'hidden' as const,
    marginVertical: 6,
  },
  themePreviewInner: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  themePreviewImage: {
    width: '100%',
    height: '100%',
  },
  themePreviewEmoji: {
    fontSize: 22,
  },
  storeItemName: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700' as const,
    textAlign: 'center' as const,
  },
  rarityLabel: {
    fontSize: 10,
    fontWeight: '600' as const,
  },
  effectDesc: {
    color: Colors.textMuted,
    fontSize: 9,
    textAlign: 'center' as const,
  },
  ownedSection: {
    alignItems: 'center',
    gap: 4,
    marginTop: 'auto' as const,
  },
  expiryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255,149,0,0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  expiryText: {
    color: '#FF9500',
    fontSize: 9,
    fontWeight: '600' as const,
  },
  expiredBadge: {
    backgroundColor: 'rgba(255,59,48,0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  expiredText: {
    color: '#FF3B30',
    fontSize: 9,
    fontWeight: '600' as const,
  },
  renewBtn: {
    backgroundColor: 'rgba(255,149,0,0.2)',
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 16,
  },
  renewBtnText: {
    color: '#FF9500',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  actionBtn: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 16,
  },
  actionBtnEquipped: {
    backgroundColor: '#34C759',
  },
  actionBtnText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '600' as const,
  },
  actionBtnTextEquipped: {
    color: '#FFF',
  },
  buyItemBtn: {
    borderRadius: 10,
    overflow: 'hidden',
    marginTop: 'auto' as const,
  },
  buyItemGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  buyItemText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  modalGradient: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: '800' as const,
  },
  modalCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalPreview: {
    alignItems: 'center',
    marginBottom: 24,
  },
  modalPreviewCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    marginBottom: 10,
    overflow: 'hidden',
  },
  modalPreviewEmoji: {
    fontSize: 32,
  },
  modalThemeImage: {
    width: 72,
    height: 72,
  },
  modalItemName: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '700' as const,
  },
  modalItemType: {
    color: Colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  durationOptions: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  durationCard: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  durationCardActive: {
    borderColor: 'transparent',
  },
  durationCardSingle: {
    flex: 1,
    maxWidth: '100%',
  },
  durationCardGradient: {
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 8,
    gap: 4,
    minHeight: 120,
  },
  durationCardInner: {
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 8,
    gap: 4,
    minHeight: 120,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 14,
  },
  bestValueTag: {
    position: 'absolute' as const,
    top: 6,
    right: 6,
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  bestValueText: {
    color: '#FFF',
    fontSize: 7,
    fontWeight: '800' as const,
  },
  bestValueTagInactive: {
    backgroundColor: 'rgba(255,149,0,0.2)',
  },
  bestValueTextInactive: {
    color: '#FF9500',
    fontSize: 7,
    fontWeight: '800' as const,
  },
  durationLabel: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700' as const,
    marginTop: 4,
  },
  durationLabelInactive: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '700' as const,
    marginTop: 4,
  },
  durationPrice: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '800' as const,
  },
  durationPriceInactive: {
    color: Colors.textMuted,
    fontSize: 16,
    fontWeight: '800' as const,
  },
  durationCoins: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 10,
    fontWeight: '500' as const,
  },
  durationCoinsInactive: {
    color: Colors.textMuted,
    fontSize: 10,
    fontWeight: '500' as const,
  },
  durationCheck: {
    position: 'absolute' as const,
    bottom: 8,
    right: 8,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSummary: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 16,
    padding: 16,
    gap: 10,
    marginBottom: 20,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryRowTotal: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
    paddingTop: 10,
    marginTop: 4,
  },
  summaryLabel: {
    color: Colors.textMuted,
    fontSize: 13,
  },
  summaryValue: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '600' as const,
  },
  summaryValueError: {
    color: '#FF6B6B',
  },
  summaryTotalLabel: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700' as const,
  },
  summaryTotalValue: {
    color: '#FFD700',
    fontSize: 16,
    fontWeight: '800' as const,
  },
  confirmBuyBtn: {
    borderRadius: 24,
    overflow: 'hidden',
  },
  confirmBuyBtnDisabled: {
    opacity: 0.75,
  },
  confirmBuyGradient: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  confirmBuyText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '800' as const,
  },
});
