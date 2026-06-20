import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import createContextHook from '@nkzw/create-context-hook';
import { AdminSport, AdminTeam, AdminMatch, Gift, AvatarFrame, EntryEffect, EmojiSet, PKChallengeBanner } from '@/types';

const ADMIN_SETTINGS_KEY = '@admin_settings';
const SPORTSBOOK_DATA_KEY = '@sportsbook_data';
const MANAGED_USERS_KEY = '@managed_users';
const MANAGED_GIFTS_KEY = '@managed_gifts';
const MANAGED_FRAMES_KEY = '@managed_frames';
const MANAGED_EFFECTS_KEY = '@managed_effects';
const MANAGED_EMOJIS_KEY = '@managed_emojis';
const PK_BANNERS_KEY = '@pk_challenge_banners';

export interface FeatureToggles {
  live_streaming: boolean;
  party_rooms: boolean;
  pk_battles: boolean;
  sports_betting: boolean;
  lottery: boolean;
  gifting: boolean;
  vip_store: boolean;
  diamond_exchange: boolean;
  agent_system: boolean;
  withdrawals: boolean;
  status_posts: boolean;
  messaging: boolean;
  beauty_filter: boolean;
  go_live: boolean;
  teen_patti: boolean;
}

export interface WalletSettings {
  minWithdrawUsd: string;
  commissionRate: string;
  taxRate: string;
  maxDailyWithdraw: string;
  withdrawEnabled: boolean;
  topupEnabled: boolean;
}

export interface PKSettings {
  coinsPerPk: string;
  pointsPerWin: string;
  matchDuration: string;
  enabled: boolean;
  autoMatch: boolean;
  minLevel: string;
}

export interface BettingSettings {
  minBet: string;
  maxBet: string;
  enabled: boolean;
  footballEnabled: boolean;
  cricketEnabled: boolean;
  maxOddsMultiplier: string;
}

export interface LotterySettings {
  enabled: boolean;
  pick3Enabled: boolean;
  pick6Enabled: boolean;
  megaEnabled: boolean;
  royaleEnabled: boolean;
  drawInterval: string;
  maxTicketsPerRound: string;
}

export interface ExchangeSettings {
  baseRate: string;
  minCoins: string;
  maxCoins: string;
  silverBonus: string;
  goldBonus: string;
  platBonus: string;
  diamondBonus: string;
}

export interface AgencyCommissionTier {
  minMembers: number;
  maxMembers: number;
  commissionPercent: number;
  label: string;
}

export interface AgentSettings {
  enabled: boolean;
  level1Rate: string;
  level2Rate: string;
  level3Rate: string;
  maxLevels: string;
  minPurchaseToQualify: string;
  agencyCommissionRate: string;
  agencyCommissionEnabled: boolean;
  commissionPayoutType: 'diamonds' | 'coins';
  perMemberDiamondBonus: string;
  milestoneBonus10: string;
  milestoneBonus50: string;
  milestoneBonus100: string;
  commissionTiers: AgencyCommissionTier[];
  autoPayoutEnabled: boolean;
  payoutCurrency: 'diamonds';
}

export interface GiftSettings {
  enabled: boolean;
  animatedGiftsEnabled: boolean;
  maxGiftPerSend: string;
  cashbackEnabled: boolean;
  globalBannerThreshold: string;
}

export interface TeenPattiSettings {
  enabled: boolean;
  roundDuration: string;
  rewardMultiplier: string;
  minBet: string;
  maxBet: string;
  bet1: string;
  bet2: string;
  bet3: string;
  bet4: string;
  maxRoundsPerSession: string;
  houseEdge: string;
  autoStartEnabled: boolean;
}

export interface SuperVipSettings {
  enabled: boolean;
  price: string;
  durationDays: string;
  dailyCoins: string;
  includedFrameId: string;
  includedEntryEffectId: string;
}

export interface DiamondWithdrawSettings {
  enabled: boolean;
  diamondToUsdRate: string;
  minDiamonds: string;
  maxDailyDiamonds: string;
  commissionRate: string;
  taxRate: string;
  processingTime: string;
  paypalEnabled: boolean;
  bankEnabled: boolean;
  usdtEnabled: boolean;
  autoApproveThreshold: string;
}

export interface AdminSettings {
  featureToggles: FeatureToggles;
  walletSettings: WalletSettings;
  pkSettings: PKSettings;
  bettingSettings: BettingSettings;
  lotterySettings: LotterySettings;
  exchangeSettings: ExchangeSettings;
  agentSettings: AgentSettings;
  giftSettings: GiftSettings;
  teenPattiSettings: TeenPattiSettings;
  diamondWithdrawSettings: DiamondWithdrawSettings;
  superVipSettings: SuperVipSettings;
}

export interface SportsbookData {
  sports: AdminSport[];
  teams: AdminTeam[];
  matches: AdminMatch[];
}

export interface ManagedUser {
  id: string;
  name: string;
  avatar: string;
  level: number;
  gender: 'male' | 'female';
  isVip: boolean;
  vipLevel: number;
  coins: number;
  diamonds: number;
  followers: number;
  following: number;
  friends: number;
  visitors: number;
  bio: string;
  frameUrl?: string;
  entryEffect?: string;
  isAgency?: boolean;
  agencyName?: string;
  specialId?: string;
  isBanned?: boolean;
  banReason?: string;
  bannedAt?: number;
}

const DEFAULT_SPORTSBOOK: SportsbookData = {
  sports: [
    { id: 'sport_football', name: 'Football', icon: '⚽', enabled: true },
    { id: 'sport_cricket', name: 'Cricket', icon: '🏏', enabled: true },
  ],
  teams: [
    { id: 'team_mci', name: 'Manchester City', shortName: 'MCI', logoUrl: 'https://images.unsplash.com/photo-1489944440615-453fc2b6a9a9?w=80&h=80&fit=crop', color: '#6CABDD', sportId: 'sport_football' },
    { id: 'team_ars', name: 'Arsenal', shortName: 'ARS', logoUrl: 'https://images.unsplash.com/photo-1560272564-c83b66b1ad12?w=80&h=80&fit=crop', color: '#EF0107', sportId: 'sport_football' },
    { id: 'team_rma', name: 'Real Madrid', shortName: 'RMA', logoUrl: '', color: '#FEBE10', sportId: 'sport_football' },
    { id: 'team_bar', name: 'Barcelona', shortName: 'BAR', logoUrl: '', color: '#A50044', sportId: 'sport_football' },
    { id: 'team_mi', name: 'Mumbai Indians', shortName: 'MI', logoUrl: '', color: '#004BA0', sportId: 'sport_cricket' },
    { id: 'team_csk', name: 'Chennai Super Kings', shortName: 'CSK', logoUrl: '', color: '#FFCB05', sportId: 'sport_cricket' },
  ],
  matches: [
    {
      id: 'match_1', sportId: 'sport_football', league: 'Premier League', leagueIcon: '🏴\u200d☠️',
      teamAId: 'team_mci', teamBId: 'team_ars', oddsHome: '1.85', oddsDraw: '3.40', oddsAway: '4.20',
      status: 'upcoming', startTimestamp: Date.now() + 3600000, isFeatured: true,
    },
    {
      id: 'match_2', sportId: 'sport_football', league: 'La Liga', leagueIcon: '🇪🇸',
      teamAId: 'team_rma', teamBId: 'team_bar', scoreA: 2, scoreB: 1,
      oddsHome: '2.10', oddsDraw: '3.25', oddsAway: '3.50',
      status: 'live', startTimestamp: Date.now() - 3900000, isFeatured: true,
    },
    {
      id: 'match_3', sportId: 'sport_cricket', league: 'IPL', leagueIcon: '🏏',
      teamAId: 'team_mi', teamBId: 'team_csk', oddsHome: '1.90', oddsDraw: '8.00', oddsAway: '1.95',
      status: 'live', startTimestamp: Date.now() - 7200000, isFeatured: true,
    },
  ],
};

const DEFAULT_SETTINGS: AdminSettings = {
  featureToggles: {
    live_streaming: true,
    party_rooms: true,
    pk_battles: true,
    sports_betting: true,
    lottery: true,
    gifting: true,
    vip_store: true,
    diamond_exchange: true,
    agent_system: true,
    withdrawals: true,
    status_posts: true,
    messaging: true,
    beauty_filter: true,
    go_live: true,
    teen_patti: true,
  },
  walletSettings: {
    minWithdrawUsd: '5',
    commissionRate: '5',
    taxRate: '10',
    maxDailyWithdraw: '500',
    withdrawEnabled: true,
    topupEnabled: true,
  },
  pkSettings: {
    coinsPerPk: '10000',
    pointsPerWin: '3',
    matchDuration: '180',
    enabled: true,
    autoMatch: true,
    minLevel: '5',
  },
  bettingSettings: {
    minBet: '10',
    maxBet: '50000',
    enabled: true,
    footballEnabled: true,
    cricketEnabled: true,
    maxOddsMultiplier: '10',
  },
  lotterySettings: {
    enabled: true,
    pick3Enabled: true,
    pick6Enabled: true,
    megaEnabled: true,
    royaleEnabled: true,
    drawInterval: '60',
    maxTicketsPerRound: '10',
  },
  exchangeSettings: {
    baseRate: '10',
    minCoins: '100',
    maxCoins: '1000000',
    silverBonus: '2',
    goldBonus: '5',
    platBonus: '8',
    diamondBonus: '12',
  },
  agentSettings: {
    enabled: true,
    level1Rate: '15',
    level2Rate: '10',
    level3Rate: '7',
    maxLevels: '10',
    minPurchaseToQualify: '1000',
    agencyCommissionRate: '5',
    agencyCommissionEnabled: true,
    commissionPayoutType: 'diamonds',
    perMemberDiamondBonus: '10',
    milestoneBonus10: '200',
    milestoneBonus50: '1500',
    milestoneBonus100: '5000',
    commissionTiers: [
      { minMembers: 1, maxMembers: 10, commissionPercent: 5, label: 'Starter' },
      { minMembers: 11, maxMembers: 30, commissionPercent: 8, label: 'Growing' },
      { minMembers: 31, maxMembers: 60, commissionPercent: 12, label: 'Established' },
      { minMembers: 61, maxMembers: 100, commissionPercent: 15, label: 'Premium' },
      { minMembers: 101, maxMembers: 999999, commissionPercent: 20, label: 'Elite' },
    ],
    autoPayoutEnabled: true,
    payoutCurrency: 'diamonds',
  },
  giftSettings: {
    enabled: true,
    animatedGiftsEnabled: true,
    maxGiftPerSend: '99',
    cashbackEnabled: true,
    globalBannerThreshold: '1000',
  },
  teenPattiSettings: {
    enabled: true,
    roundDuration: '30',
    rewardMultiplier: '2.9',
    minBet: '100',
    maxBet: '100000',
    bet1: '100',
    bet2: '1000',
    bet3: '10000',
    bet4: '100000',
    maxRoundsPerSession: '50',
    houseEdge: '3',
    autoStartEnabled: true,
  },
  diamondWithdrawSettings: {
    enabled: true,
    diamondToUsdRate: '0.01',
    minDiamonds: '500',
    maxDailyDiamonds: '50000',
    commissionRate: '5',
    taxRate: '10',
    processingTime: '24',
    paypalEnabled: true,
    bankEnabled: true,
    usdtEnabled: true,
    autoApproveThreshold: '1000',
  },
  superVipSettings: {
    enabled: true,
    price: '50000',
    durationDays: '30',
    dailyCoins: '100',
    includedFrameId: '',
    includedEntryEffectId: '',
  },
};

export const [AdminSettingsProvider, useAdminSettings] = createContextHook(() => {
  const _queryClient = useQueryClient();
  const [settings, setSettings] = useState<AdminSettings>(DEFAULT_SETTINGS);
  const [sportsbook, setSportsbook] = useState<SportsbookData>(DEFAULT_SPORTSBOOK);
  const settingsLoadedRef = useRef<boolean>(false);
  const sportsbookLoadedRef = useRef<boolean>(false);

  const settingsQuery = useQuery({
    queryKey: ['admin-settings'],
    queryFn: async () => {
      const stored = await AsyncStorage.getItem(ADMIN_SETTINGS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as Partial<AdminSettings>;
        const merged: AdminSettings = {
          featureToggles: { ...DEFAULT_SETTINGS.featureToggles, ...parsed.featureToggles },
          walletSettings: { ...DEFAULT_SETTINGS.walletSettings, ...parsed.walletSettings },
          pkSettings: { ...DEFAULT_SETTINGS.pkSettings, ...parsed.pkSettings },
          bettingSettings: { ...DEFAULT_SETTINGS.bettingSettings, ...parsed.bettingSettings },
          lotterySettings: { ...DEFAULT_SETTINGS.lotterySettings, ...parsed.lotterySettings },
          exchangeSettings: { ...DEFAULT_SETTINGS.exchangeSettings, ...parsed.exchangeSettings },
          agentSettings: { ...DEFAULT_SETTINGS.agentSettings, ...parsed.agentSettings },
          giftSettings: { ...DEFAULT_SETTINGS.giftSettings, ...parsed.giftSettings },
          teenPattiSettings: { ...DEFAULT_SETTINGS.teenPattiSettings, ...parsed.teenPattiSettings },
          diamondWithdrawSettings: { ...DEFAULT_SETTINGS.diamondWithdrawSettings, ...parsed.diamondWithdrawSettings },
          superVipSettings: { ...DEFAULT_SETTINGS.superVipSettings, ...parsed.superVipSettings },
        };
        console.log('[AdminSettings] Loaded from storage');
        return merged;
      }
      console.log('[AdminSettings] Using defaults');
      return DEFAULT_SETTINGS;
    },
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
  });

  const sportsbookQuery = useQuery({
    queryKey: ['sportsbook-data'],
    queryFn: async () => {
      const stored = await AsyncStorage.getItem(SPORTSBOOK_DATA_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as Partial<SportsbookData>;
        const merged: SportsbookData = {
          sports: parsed.sports ?? DEFAULT_SPORTSBOOK.sports,
          teams: parsed.teams ?? DEFAULT_SPORTSBOOK.teams,
          matches: parsed.matches ?? DEFAULT_SPORTSBOOK.matches,
        };
        console.log('[Sportsbook] Loaded from storage');
        return merged;
      }
      console.log('[Sportsbook] Using defaults');
      return DEFAULT_SPORTSBOOK;
    },
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
  });

  const saveMutation = useMutation({
    mutationFn: async (newSettings: AdminSettings) => {
      await AsyncStorage.setItem(ADMIN_SETTINGS_KEY, JSON.stringify(newSettings));
      console.log('[AdminSettings] Saved to storage');
      return newSettings;
    },
  });

  const saveSportsbookMutation = useMutation({
    mutationFn: async (data: SportsbookData) => {
      await AsyncStorage.setItem(SPORTSBOOK_DATA_KEY, JSON.stringify(data));
      console.log('[Sportsbook] Saved to storage');
      return data;
    },
  });

  useEffect(() => {
    if (settingsQuery.data && !settingsLoadedRef.current) {
      settingsLoadedRef.current = true;
      setSettings(settingsQuery.data);
    }
  }, [settingsQuery.data]);

  useEffect(() => {
    if (sportsbookQuery.data && !sportsbookLoadedRef.current) {
      sportsbookLoadedRef.current = true;
      setSportsbook(sportsbookQuery.data);
    }
  }, [sportsbookQuery.data]);

  const { mutate: saveSettings } = saveMutation;
  const { mutate: saveSportsbookData } = saveSportsbookMutation;

  const updateSettings = useCallback((updates: Partial<AdminSettings>) => {
    setSettings(prev => {
      const newSettings = { ...prev, ...updates };
      saveSettings(newSettings);
      return newSettings;
    });
  }, [saveSettings]);

  const toggleFeature = useCallback((featureId: keyof FeatureToggles) => {
    setSettings(prev => {
      const newToggles = { ...prev.featureToggles, [featureId]: !prev.featureToggles[featureId] };
      const newSettings = { ...prev, featureToggles: newToggles };
      saveSettings(newSettings);
      return newSettings;
    });
  }, [saveSettings]);

  const featureToggles = settings.featureToggles;
  const isFeatureEnabled = useCallback((featureId: keyof FeatureToggles): boolean => {
    return featureToggles[featureId] ?? true;
  }, [featureToggles]);

  const updateSportsbook = useCallback((updates: Partial<SportsbookData>) => {
    setSportsbook(prev => {
      const newData = { ...prev, ...updates };
      saveSportsbookData(newData);
      return newData;
    });
  }, [saveSportsbookData]);

  const addSport = useCallback((sport: AdminSport) => {
    setSportsbook(prev => {
      const newData = { ...prev, sports: [...prev.sports, sport] };
      saveSportsbookData(newData);
      return newData;
    });
  }, [saveSportsbookData]);

  const updateSport = useCallback((id: string, updates: Partial<AdminSport>) => {
    setSportsbook(prev => {
      const newData = { ...prev, sports: prev.sports.map(s => s.id === id ? { ...s, ...updates } : s) };
      saveSportsbookData(newData);
      return newData;
    });
  }, [saveSportsbookData]);

  const deleteSport = useCallback((id: string) => {
    setSportsbook(prev => {
      const newData = {
        sports: prev.sports.filter(s => s.id !== id),
        teams: prev.teams.filter(t => t.sportId !== id),
        matches: prev.matches.filter(m => m.sportId !== id),
      };
      saveSportsbookData(newData);
      return newData;
    });
  }, [saveSportsbookData]);

  const addTeam = useCallback((team: AdminTeam) => {
    setSportsbook(prev => {
      const newData = { ...prev, teams: [...prev.teams, team] };
      saveSportsbookData(newData);
      return newData;
    });
  }, [saveSportsbookData]);

  const updateTeam = useCallback((id: string, updates: Partial<AdminTeam>) => {
    setSportsbook(prev => {
      const newData = { ...prev, teams: prev.teams.map(t => t.id === id ? { ...t, ...updates } : t) };
      saveSportsbookData(newData);
      return newData;
    });
  }, [saveSportsbookData]);

  const deleteTeam = useCallback((id: string) => {
    setSportsbook(prev => {
      const newData = {
        ...prev,
        teams: prev.teams.filter(t => t.id !== id),
        matches: prev.matches.filter(m => m.teamAId !== id && m.teamBId !== id),
      };
      saveSportsbookData(newData);
      return newData;
    });
  }, [saveSportsbookData]);

  const addMatch = useCallback((match: AdminMatch) => {
    setSportsbook(prev => {
      const newData = { ...prev, matches: [...prev.matches, match] };
      saveSportsbookData(newData);
      return newData;
    });
  }, [saveSportsbookData]);

  const updateMatch = useCallback((id: string, updates: Partial<AdminMatch>) => {
    setSportsbook(prev => {
      const newData = { ...prev, matches: prev.matches.map(m => m.id === id ? { ...m, ...updates } : m) };
      saveSportsbookData(newData);
      return newData;
    });
  }, [saveSportsbookData]);

  const deleteMatch = useCallback((id: string) => {
    setSportsbook(prev => {
      const newData = { ...prev, matches: prev.matches.filter(m => m.id !== id) };
      saveSportsbookData(newData);
      return newData;
    });
  }, [saveSportsbookData]);

  const [managedUsers, setManagedUsersState] = useState<ManagedUser[]>([]);

  const usersQuery = useQuery({
    queryKey: ['managed-users'],
    queryFn: async () => {
      const stored = await AsyncStorage.getItem(MANAGED_USERS_KEY);
      if (stored) {
        console.log('[ManagedUsers] Loaded from storage');
        return JSON.parse(stored) as ManagedUser[];
      }
      console.log('[ManagedUsers] No stored users');
      return [] as ManagedUser[];
    },
    staleTime: Infinity,
  });

  const usersLoadedRef = useRef<boolean>(false);

  const saveUsersMutation = useMutation({
    mutationFn: async (users: ManagedUser[]) => {
      await AsyncStorage.setItem(MANAGED_USERS_KEY, JSON.stringify(users));
      console.log('[ManagedUsers] Saved to storage');
      return users;
    },
  });

  useEffect(() => {
    if (usersQuery.data && usersQuery.data.length > 0 && !usersLoadedRef.current) {
      usersLoadedRef.current = true;
      setManagedUsersState(usersQuery.data);
    }
  }, [usersQuery.data]);

  const { mutate: saveUsersData } = saveUsersMutation;

  const setManagedUsers = useCallback((updater: ManagedUser[] | ((prev: ManagedUser[]) => ManagedUser[])) => {
    setManagedUsersState(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveUsersData(next);
      return next;
    });
  }, [saveUsersData]);

  const updateUser = useCallback((userId: string, updates: Partial<ManagedUser>) => {
    setManagedUsers(prev => prev.map(u => u.id === userId ? { ...u, ...updates } : u));
  }, [setManagedUsers]);

  const banUser = useCallback((userId: string, reason?: string) => {
    updateUser(userId, { isBanned: true, banReason: reason ?? 'Banned by admin', bannedAt: Date.now() });
  }, [updateUser]);

  const unbanUser = useCallback((userId: string) => {
    updateUser(userId, { isBanned: false, banReason: undefined, bannedAt: undefined });
  }, [updateUser]);

  const setUserVipLevel = useCallback((userId: string, vipLevel: number) => {
    updateUser(userId, { isVip: vipLevel > 0, vipLevel });
  }, [updateUser]);

  const setUserLevel = useCallback((userId: string, level: number) => {
    updateUser(userId, { level });
  }, [updateUser]);

  const setUserCoins = useCallback((userId: string, coins: number) => {
    updateUser(userId, { coins });
  }, [updateUser]);

  const setUserDiamonds = useCallback((userId: string, diamonds: number) => {
    updateUser(userId, { diamonds });
  }, [updateUser]);

  const setUserFrame = useCallback((userId: string, frameUrl: string | undefined) => {
    updateUser(userId, { frameUrl });
  }, [updateUser]);

  const setUserEntryEffect = useCallback((userId: string, entryEffect: string | undefined) => {
    updateUser(userId, { entryEffect });
  }, [updateUser]);

  const setUserAgent = useCallback((userId: string, isAgency: boolean, agencyName?: string) => {
    updateUser(userId, { isAgency, agencyName });
  }, [updateUser]);

  const [managedGifts, setManagedGiftsState] = useState<Gift[]>([]);
  const [giftsInitialized, setGiftsInitialized] = useState<boolean>(false);

  const giftsQuery = useQuery({
    queryKey: ['managed-gifts'],
    queryFn: async () => {
      const stored = await AsyncStorage.getItem(MANAGED_GIFTS_KEY);
      if (stored) {
        console.log('[ManagedGifts] Loaded from storage');
        return JSON.parse(stored) as Gift[];
      }
      console.log('[ManagedGifts] No stored gifts');
      return null;
    },
    staleTime: Infinity,
  });

  const saveGiftsMutation = useMutation({
    mutationFn: async (gifts: Gift[]) => {
      await AsyncStorage.setItem(MANAGED_GIFTS_KEY, JSON.stringify(gifts));
      console.log('[ManagedGifts] Saved to storage');
      return gifts;
    },
  });

  useEffect(() => {
    if (giftsQuery.data !== undefined && !giftsInitialized) {
      if (giftsQuery.data !== null) {
        setManagedGiftsState(giftsQuery.data);
      }
      setGiftsInitialized(true);
    }
  }, [giftsQuery.data, giftsInitialized]);

  const { mutate: saveGiftsData } = saveGiftsMutation;

  const setManagedGifts = useCallback((updater: Gift[] | ((prev: Gift[]) => Gift[])) => {
    setManagedGiftsState(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveGiftsData(next);
      return next;
    });
  }, [saveGiftsData]);

  const [managedFrames, setManagedFramesState] = useState<AvatarFrame[]>([]);
  const [framesInitialized, setFramesInitialized] = useState<boolean>(false);

  const framesQuery = useQuery({
    queryKey: ['managed-frames'],
    queryFn: async () => {
      const stored = await AsyncStorage.getItem(MANAGED_FRAMES_KEY);
      if (stored) {
        console.log('[ManagedFrames] Loaded from storage');
        return JSON.parse(stored) as AvatarFrame[];
      }
      console.log('[ManagedFrames] No stored frames');
      return null;
    },
    staleTime: Infinity,
  });

  const saveFramesMutation = useMutation({
    mutationFn: async (frames: AvatarFrame[]) => {
      await AsyncStorage.setItem(MANAGED_FRAMES_KEY, JSON.stringify(frames));
      console.log('[ManagedFrames] Saved to storage');
      return frames;
    },
  });

  useEffect(() => {
    if (framesQuery.data !== undefined && !framesInitialized) {
      if (framesQuery.data !== null) {
        setManagedFramesState(framesQuery.data);
      }
      setFramesInitialized(true);
    }
  }, [framesQuery.data, framesInitialized]);

  const { mutate: saveFramesData } = saveFramesMutation;

  const setManagedFrames = useCallback((updater: AvatarFrame[] | ((prev: AvatarFrame[]) => AvatarFrame[])) => {
    setManagedFramesState(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveFramesData(next);
      return next;
    });
  }, [saveFramesData]);

  const [managedEffects, setManagedEffectsState] = useState<EntryEffect[]>([]);
  const [effectsInitialized, setEffectsInitialized] = useState<boolean>(false);

  const [managedEmojis, setManagedEmojisState] = useState<EmojiSet[]>([]);
  const [emojisInitialized, setEmojisInitialized] = useState<boolean>(false);

  const emojisQuery = useQuery({
    queryKey: ['managed-emojis'],
    queryFn: async () => {
      const stored = await AsyncStorage.getItem(MANAGED_EMOJIS_KEY);
      if (stored) {
        console.log('[ManagedEmojis] Loaded from storage');
        return JSON.parse(stored) as EmojiSet[];
      }
      console.log('[ManagedEmojis] No stored emojis');
      return null;
    },
    staleTime: Infinity,
  });

  const saveEmojisMutation = useMutation({
    mutationFn: async (emojis: EmojiSet[]) => {
      await AsyncStorage.setItem(MANAGED_EMOJIS_KEY, JSON.stringify(emojis));
      console.log('[ManagedEmojis] Saved to storage');
      return emojis;
    },
  });

  useEffect(() => {
    if (emojisQuery.data !== undefined && !emojisInitialized) {
      if (emojisQuery.data !== null) {
        setManagedEmojisState(emojisQuery.data);
      }
      setEmojisInitialized(true);
    }
  }, [emojisQuery.data, emojisInitialized]);

  const { mutate: saveEmojisData } = saveEmojisMutation;

  const setManagedEmojis = useCallback((updater: EmojiSet[] | ((prev: EmojiSet[]) => EmojiSet[])) => {
    setManagedEmojisState(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveEmojisData(next);
      return next;
    });
  }, [saveEmojisData]);

  const [pkBanners, setPkBannersState] = useState<PKChallengeBanner[]>([]);
  const [pkBannersInitialized, setPkBannersInitialized] = useState<boolean>(false);

  const pkBannersQuery = useQuery({
    queryKey: ['pk-challenge-banners'],
    queryFn: async () => {
      const stored = await AsyncStorage.getItem(PK_BANNERS_KEY);
      if (stored) {
        console.log('[PKBanners] Loaded from storage');
        return JSON.parse(stored) as PKChallengeBanner[];
      }
      console.log('[PKBanners] No stored banners');
      return null;
    },
    staleTime: Infinity,
  });

  const savePkBannersMutation = useMutation({
    mutationFn: async (banners: PKChallengeBanner[]) => {
      await AsyncStorage.setItem(PK_BANNERS_KEY, JSON.stringify(banners));
      console.log('[PKBanners] Saved to storage');
      return banners;
    },
  });

  useEffect(() => {
    if (pkBannersQuery.data !== undefined && !pkBannersInitialized) {
      if (pkBannersQuery.data !== null) {
        setPkBannersState(pkBannersQuery.data);
      }
      setPkBannersInitialized(true);
    }
  }, [pkBannersQuery.data, pkBannersInitialized]);

  const { mutate: savePkBannersData } = savePkBannersMutation;

  const setPkBanners = useCallback((updater: PKChallengeBanner[] | ((prev: PKChallengeBanner[]) => PKChallengeBanner[])) => {
    setPkBannersState(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      savePkBannersData(next);
      return next;
    });
  }, [savePkBannersData]);

  const effectsQuery = useQuery({
    queryKey: ['managed-effects'],
    queryFn: async () => {
      const stored = await AsyncStorage.getItem(MANAGED_EFFECTS_KEY);
      if (stored) {
        console.log('[ManagedEffects] Loaded from storage');
        return JSON.parse(stored) as EntryEffect[];
      }
      console.log('[ManagedEffects] No stored effects');
      return null;
    },
    staleTime: Infinity,
  });

  const saveEffectsMutation = useMutation({
    mutationFn: async (effects: EntryEffect[]) => {
      await AsyncStorage.setItem(MANAGED_EFFECTS_KEY, JSON.stringify(effects));
      console.log('[ManagedEffects] Saved to storage');
      return effects;
    },
  });

  useEffect(() => {
    if (effectsQuery.data !== undefined && !effectsInitialized) {
      if (effectsQuery.data !== null) {
        setManagedEffectsState(effectsQuery.data);
      }
      setEffectsInitialized(true);
    }
  }, [effectsQuery.data, effectsInitialized]);

  const { mutate: saveEffectsData } = saveEffectsMutation;

  const setManagedEffects = useCallback((updater: EntryEffect[] | ((prev: EntryEffect[]) => EntryEffect[])) => {
    setManagedEffectsState(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveEffectsData(next);
      return next;
    });
  }, [saveEffectsData]);

  return useMemo(() => ({
    settings,
    updateSettings,
    toggleFeature,
    isFeatureEnabled,
    isLoading: settingsQuery.isLoading,
    isSaving: saveMutation.isPending,
    sportsbook,
    updateSportsbook,
    addSport,
    updateSport,
    deleteSport,
    addTeam,
    updateTeam,
    deleteTeam,
    addMatch,
    updateMatch,
    deleteMatch,
    managedUsers,
    setManagedUsers,
    updateUser,
    banUser,
    unbanUser,
    setUserVipLevel,
    setUserLevel,
    setUserCoins,
    setUserDiamonds,
    setUserFrame,
    setUserEntryEffect,
    setUserAgent,
    managedGifts,
    setManagedGifts,
    giftsInitialized,
    managedFrames,
    setManagedFrames,
    framesInitialized,
    managedEffects,
    setManagedEffects,
    effectsInitialized,
    managedEmojis,
    setManagedEmojis,
    emojisInitialized,
    pkBanners,
    setPkBanners,
    pkBannersInitialized,
  }), [
    settings, updateSettings, toggleFeature, isFeatureEnabled,
    settingsQuery.isLoading, saveMutation.isPending,
    sportsbook, updateSportsbook,
    addSport, updateSport, deleteSport,
    addTeam, updateTeam, deleteTeam,
    addMatch, updateMatch, deleteMatch,
    managedUsers, setManagedUsers, updateUser,
    banUser, unbanUser, setUserVipLevel, setUserLevel,
    setUserCoins, setUserDiamonds, setUserFrame, setUserEntryEffect, setUserAgent,
    managedGifts, setManagedGifts, giftsInitialized,
    managedFrames, setManagedFrames, framesInitialized,
    managedEffects, setManagedEffects, effectsInitialized,
    managedEmojis, setManagedEmojis, emojisInitialized,
    pkBanners, setPkBanners, pkBannersInitialized,
  ]);
});
