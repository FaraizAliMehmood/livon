import React, { useMemo, useRef, useEffect } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import ZegoUIKitPrebuiltLiveAudioRoom, {
  HOST_DEFAULT_CONFIG,
  AUDIENCE_DEFAULT_CONFIG,
  ZegoLiveAudioRoomRole,
} from '@zegocloud/zego-uikit-prebuilt-live-audio-room-rn';
import { useZegoCloud } from '../providers/ZegoCloudProvider';
import { sanitizeZegoId, zegoRoomIdFromPartyId } from '../utils/zego-ids';
import Colors from '../constants/colors';
import type { ZegoPrebuiltAudioRoomProps } from '../types/zego-audio-room';

const hiddenMenuBarConfig = {
  hostButtons: [] as number[],
  speakerButtons: [] as number[],
  audienceButtons: [] as number[],
  hostExtendButtons: [] as number[],
  speakerExtendButtons: [] as number[],
  audienceExtendButtons: [] as number[],
  maxCount: 0,
};

function runAfterZegoRender(fn: () => void) {
  setTimeout(fn, 0);
}

function ZegoPrebuiltAudioRoomNative({
  roomId,
  userId,
  userName,
  role,
  seatIndex = 1,
  micEnabled = true,
  cameraEnabled = false,
  onLeave,
  onUserCountChanged,
  style,
}: ZegoPrebuiltAudioRoomProps) {
  const { config, isConfigured } = useZegoCloud();
  const onUserCountChangedRef = useRef(onUserCountChanged);
  const onLeaveRef = useRef(onLeave);

  useEffect(() => {
    onUserCountChangedRef.current = onUserCountChanged;
  }, [onUserCountChanged]);

  useEffect(() => {
    onLeaveRef.current = onLeave;
  }, [onLeave]);

  const zegoRoomId = useMemo(() => zegoRoomIdFromPartyId(roomId), [roomId]);
  const zegoUserId = useMemo(() => sanitizeZegoId(userId, 'user'), [userId]);
  const zegoUserName = useMemo(() => sanitizeZegoId(userName, 'Guest'), [userName]);
  const appId = useMemo(() => parseInt(config.appId, 10), [config.appId]);

  const prebuiltConfig = useMemo(() => {
    const shared = {
      hostSeatIndexes: [0],
      useSpeakerWhenJoining: true,
      bottomMenuBarConfig: hiddenMenuBarConfig,
      topMenuBarConfig: { buttons: [] as number[] },
      onUserCountOrPropertyChanged: (userList: { userID: string }[]) => {
        const count = userList.length;
        runAfterZegoRender(() => {
          onUserCountChangedRef.current?.(count);
        });
      },
      onLeaveConfirmation: () => {
        runAfterZegoRender(() => {
          onLeaveRef.current?.();
        });
      },
    };

    if (role === 'host') {
      return {
        ...HOST_DEFAULT_CONFIG,
        ...shared,
        turnOnMicrophoneWhenJoining: micEnabled,
      };
    }

    if (role === 'cohost') {
      return {
        ...AUDIENCE_DEFAULT_CONFIG,
        ...shared,
        role: ZegoLiveAudioRoomRole.speaker,
        takeSeatIndexWhenJoining: seatIndex,
        turnOnMicrophoneWhenJoining: micEnabled,
      };
    }

    return {
      ...AUDIENCE_DEFAULT_CONFIG,
      ...shared,
    };
  }, [role, seatIndex, micEnabled]);

  if (!isConfigured || !appId || !config.appSign) {
    return (
      <View style={[styles.fallback, style]}>
        <Text style={styles.fallbackTitle}>ZegoCloud Not Configured</Text>
        <Text style={styles.fallbackText}>
          Set ZEGO_APP_ID and ZEGO_APP_SIGN in lib/config.ts to enable live audio.
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, style]}>
      <ZegoUIKitPrebuiltLiveAudioRoom
        appID={appId}
        appSign={config.appSign}
        userID={zegoUserId}
        userName={zegoUserName}
        roomID={zegoRoomId}
        config={prebuiltConfig}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#0B0B1A',
  },
  fallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    backgroundColor: '#0B0B1A',
  },
  fallbackTitle: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 8,
  },
  fallbackText: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
});

export default React.memo(ZegoPrebuiltAudioRoomNative);
