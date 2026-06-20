import { StatusBar, StyleSheet, View, ActivityIndicator } from 'react-native';
import {
  SafeAreaProvider,
  initialWindowMetrics,
} from 'react-native-safe-area-context';

import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StripeProvider } from '@stripe/stripe-react-native';
import { trpc, trpcClient } from './lib/trpc';
import { STRIPE_PUBLISHABLE_KEY } from './lib/config';
import { AdminSettingsProvider } from './providers/AdminSettingsProvider';
import { AuthProvider, useAuth } from './providers/AuthProvider';
import { NotificationProvider } from './providers/NotificationProvider';
import { CoinTransferProvider } from './providers/CoinTransferProvider';
import { FrameProvider } from './providers/FrameProvider';
import WalletScreen from './pages/wallet';
import DiamondWithdrawScreen from './pages/diamond-withdraw';
import DiamondExchangeScreen from './pages/diamond-exchange';
import AgentMLMScreen from './pages/agent-mlm';
import CoinTransferScreen from './pages/coin-transfer';
import VipStoreScreen from './pages/vip-store';
import StreamViewerScreen from './pages/stream-viewer';
import StatusScreen from './pages/status';
import SportsBettingScreen from './pages/sports-betting';
import RankingScreen from './pages/ranking';
import PKChallengeScreen from './pages/pk-challenge';
import PKBattleScreen from './pages/pk-battle';
import OwnerPanelScreen from './pages/owner-panel';
import LotteryScreen from './pages/lottery';
import LiveScheduleScreen from './pages/live-schedule';
import LiveBroadcastScreen from './pages/live-broadcast';
import LevelListScreen from './pages/level-list';
import GiftStatsScreen from './pages/gift-stats';
import ChatScreen from './pages/chat';
import AudioRoomScreen from './pages/audio-room';
import JoinAgencyScreen from './pages/join-agency';
import LoginScreen from './pages/login';
import SignUpScreen from './pages/sign-up';
import MainTabs from './navigation/MainTabs';
import { ZegoCloudProvider } from './providers/ZegoCloudProvider';
import Colors from './constants/colors';
import type { RootStackParamList } from './types/navigation';

const Stack = createNativeStackNavigator<RootStackParamList>();
const queryClient = new QueryClient();

function RootNavigator() {
  const { isAuthenticated, isInitialized } = useAuth();

  if (!isInitialized) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <Stack.Navigator
      screenOptions={{ headerShown: false }}
      initialRouteName={isAuthenticated ? 'MainTabs' : 'Login'}
    >
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen
        name="SignUp"
        component={SignUpScreen}
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen name="MainTabs" component={MainTabs} />

      <Stack.Screen
        name="AudioRoom"
        component={AudioRoomScreen}
        options={{ animation: 'slide_from_bottom' }}
      />

      <Stack.Screen name="Chat" component={ChatScreen} />

      <Stack.Screen
        name="LiveBroadcast"
        component={LiveBroadcastScreen}
        options={{ animation: 'fade' }}
      />

      <Stack.Screen name="LiveSchedule" component={LiveScheduleScreen} />

      <Stack.Screen name="OwnerPanel" component={OwnerPanelScreen} />

      <Stack.Screen name="Lottery" component={LotteryScreen} />

      <Stack.Screen name="PKBattle" component={PKBattleScreen} />

      <Stack.Screen name="PKChallenge" component={PKChallengeScreen} />

      <Stack.Screen name="Ranking" component={RankingScreen} />

      <Stack.Screen name="SportsBetting" component={SportsBettingScreen} />
      <Stack.Screen name="Status" component={StatusScreen} />

      <Stack.Screen name="StreamViewer" component={StreamViewerScreen} />
      <Stack.Screen name="VipStore" component={VipStoreScreen} />
      <Stack.Screen name="Wallet" component={WalletScreen} />

      <Stack.Screen name="DiamondWithdraw" component={DiamondWithdrawScreen} />

      <Stack.Screen name="DiamondExchange" component={DiamondExchangeScreen} />

      <Stack.Screen name="AgentMLM" component={AgentMLMScreen} />

      <Stack.Screen name="CoinTransfer" component={CoinTransferScreen} />

      <Stack.Screen name="LevelList" component={LevelListScreen} />

      <Stack.Screen name="JoinAgency" component={JoinAgencyScreen} />

      <Stack.Screen name="GiftStats" component={GiftStatsScreen} />
    </Stack.Navigator>
  );
}

function App() {
  return (
    <StripeProvider publishableKey={STRIPE_PUBLISHABLE_KEY}>
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <NotificationProvider>
          <AdminSettingsProvider>
            <CoinTransferProvider>
              <FrameProvider>
                <ZegoCloudProvider>
                  <SafeAreaProvider initialMetrics={initialWindowMetrics}>
                    <StatusBar barStyle="light-content" />
                    <NavigationContainer>
                      <RootNavigator />
                    </NavigationContainer>
                  </SafeAreaProvider>
                </ZegoCloudProvider>
              </FrameProvider>
            </CoinTransferProvider>
          </AdminSettingsProvider>
          </NotificationProvider>
        </AuthProvider>
      </QueryClientProvider>
    </trpc.Provider>
    </StripeProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: Colors.dark,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default App;
