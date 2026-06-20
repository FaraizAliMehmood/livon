import { useState, useEffect, useCallback, useMemo, useRef, } from 'react';
import createContextHook from '@nkzw/create-context-hook';
import { ZEGO_APP_ID, ZEGO_APP_SIGN, ZEGO_SERVER_URL } from '@/lib/config';
import type { ZegoScenario } from '@/utils/zego-config';

export interface ZegoCloudConfig {
  appId: string;
  appSign: string;
  serverUrl: string;
  enabled: boolean;
  isConfigured: boolean;
}

export interface ZegoAdminConfig {
  appId: string;
  appSignConfigured: boolean;
  appSignPreview: string;
  serverUrl: string;
  enabled: boolean;
}

export interface ActiveZegoRoom {
  roomId: string;
  scenario: ZegoScenario;
  role: 'host' | 'audience' | 'cohost';
  joinedAt: number;
  userCount: number;
}

const STATIC_CONFIG: ZegoCloudConfig = {
  appId: ZEGO_APP_ID,
  appSign: ZEGO_APP_SIGN,
  serverUrl: ZEGO_SERVER_URL,
  enabled: true,
  isConfigured: ZEGO_APP_ID.length > 0 && ZEGO_APP_SIGN.length > 0,
};

export const [ZegoCloudProvider, useZegoCloud] = createContextHook(() => {
  const [activeRoom, setActiveRoom] = useState<ActiveZegoRoom | null>(null);
  const [connectionQuality, setConnectionQuality] = useState<'excellent' | 'good' | 'poor' | 'disconnected'>('disconnected');
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const config = STATIC_CONFIG;

  const refreshConfig = useCallback(() => {
    console.log('[ZegoCloud] Using static config from lib/config.ts');
  }, []);

  const requestToken = useCallback(async (_roomId: string) => {
    return null;
  }, []);

  const joinRoom = useCallback((roomId: string, scenario: ZegoScenario, role: 'host' | 'audience' | 'cohost') => {
    setActiveRoom({
      roomId,
      scenario,
      role,
      joinedAt: Date.now(),
      userCount: 1,
    });
    setConnectionQuality('good');
    console.log('[ZegoCloud] Joined room:', roomId, 'as', role, 'scenario:', scenario);
  }, []);

  const leaveRoom = useCallback(() => {
    setActiveRoom(prev => {
      if (prev) {
        console.log('[ZegoCloud] Left room:', prev.roomId);
      }
      return null;
    });
    setConnectionQuality('disconnected');
    if (reconnectTimer.current) {
      clearTimeout(reconnectTimer.current);
      reconnectTimer.current = null;
    }
  }, []);

  const updateRoomUserCount = useCallback((count: number) => {
    setActiveRoom(prev => prev ? { ...prev, userCount: count } : null);
  }, []);

  const generateRoomId = useCallback((prefix: string, uniqueId?: string) => {
    const id = uniqueId ?? `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    return `${prefix}_${id}`;
  }, []);

  useEffect(() => {
    console.log('[ZegoCloud] Static config ready:', {
      appId: config.appId,
      serverUrl: config.serverUrl,
      isConfigured: config.isConfigured,
    });
    return () => {
      if (reconnectTimer.current) {
        clearTimeout(reconnectTimer.current);
      }
    };
  }, [config.appId, config.isConfigured, config.serverUrl]);

  return useMemo(() => ({
    config,
    isConfigured: config.isConfigured,
    isLoading: false,
    loadError: null,
    refreshConfig,
    requestToken,
    activeRoom,
    connectionQuality,
    joinRoom,
    leaveRoom,
    updateRoomUserCount,
    generateRoomId,
  }), [config, refreshConfig, requestToken, activeRoom, connectionQuality, joinRoom, leaveRoom, updateRoomUserCount, generateRoomId]);
});
