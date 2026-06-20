import { useEffect, useRef, type ReactNode } from 'react';
import { useAuth } from './AuthProvider';
import { getDeviceToken, onTokenRefresh } from '../lib/notifications';
import { updateDeviceToken } from '../lib/api';

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, isInitialized } = useAuth();
  const lastSyncedTokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isInitialized || !isAuthenticated) {
      lastSyncedTokenRef.current = null;
      return;
    }

    let unsubscribeTokenRefresh: (() => void) | undefined;

    const syncToken = async (token: string) => {
      if (lastSyncedTokenRef.current === token) return;
      try {
        await updateDeviceToken(token);
        lastSyncedTokenRef.current = token;
        console.log('[Notifications] Device token synced to server');
      } catch (err) {
        console.log('[Notifications] Failed to sync device token:', err);
      }
    };

    void (async () => {
      const token = await getDeviceToken();
      if (token) {
        await syncToken(token);
      }
    })();

    unsubscribeTokenRefresh = onTokenRefresh((token) => {
      void syncToken(token);
    });

    return () => {
      unsubscribeTokenRefresh?.();
    };
  }, [isAuthenticated, isInitialized]);

  return children;
}
