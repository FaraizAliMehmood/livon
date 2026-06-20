import { PermissionsAndroid, Platform } from 'react-native';
import messaging, {
  AuthorizationStatus,
  FirebaseMessagingTypes,
} from '@react-native-firebase/messaging';

export type NotificationPermissionStatus = 'granted' | 'denied' | 'not_determined';

export async function requestNotificationPermission(): Promise<NotificationPermissionStatus> {
  if (Platform.OS === 'android') {
    if (Platform.Version >= 33) {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
      );
      return result === PermissionsAndroid.RESULTS.GRANTED ? 'granted' : 'denied';
    }
    return 'granted';
  }

  const authStatus = await messaging().requestPermission();
  const enabled =
    authStatus === AuthorizationStatus.AUTHORIZED ||
    authStatus === AuthorizationStatus.PROVISIONAL;

  if (enabled) return 'granted';
  if (authStatus === AuthorizationStatus.DENIED) return 'denied';
  return 'not_determined';
}

export async function getDeviceToken(): Promise<string | null> {
  const permission = await requestNotificationPermission();
  if (permission !== 'granted') {
    console.log('[Notifications] Permission not granted:', permission);
    return null;
  }

  if (Platform.OS === 'ios') {
    await messaging().registerDeviceForRemoteMessages();
  }

  const token = await messaging().getToken();
  console.log('[Notifications] FCM device token:', token);
  return token || null;
}

export function onTokenRefresh(listener: (token: string) => void): () => void {
  return messaging().onTokenRefresh(listener);
}

export function onForegroundMessage(
  listener: (message: FirebaseMessagingTypes.RemoteMessage) => void,
): () => void {
  return messaging().onMessage(listener);
}
