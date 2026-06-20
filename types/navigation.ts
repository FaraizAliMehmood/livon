import type { NavigatorScreenParams } from '@react-navigation/native';

export type MainTabParamList = {
  Home: undefined;
  Party: undefined;
  GoLive: undefined;
  Messages: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Login: undefined;
  SignUp: undefined;
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  Wallet: undefined;
  DiamondWithdraw: undefined;
  DiamondExchange: undefined;
  AgentMLM: undefined;
  CoinTransfer: undefined;
  VipStore: undefined;
  StreamViewer: { id?: string };
  Status: undefined;
  SportsBetting: undefined;
  Ranking: undefined;
  PKChallenge: undefined;
  PKBattle: undefined;
  OwnerPanel: undefined;
  Lottery: undefined;
  LiveSchedule: undefined;
  LiveBroadcast: { title?: string; type?: 'video' | 'audio'; seats?: string };
  LevelList: undefined;
  JoinAgency: undefined;
  GiftStats: undefined;
  Chat: { userId: string; isFriend?: string };
  AudioRoom: {
    id?: string;
    create?: boolean;
    name?: string;
    type?: 'audio' | 'video';
    isPrivate?: boolean;
  };
};
