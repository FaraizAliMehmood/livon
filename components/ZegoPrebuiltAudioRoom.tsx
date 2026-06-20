import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { View, StyleSheet } from 'react-native';
import { sanitizeZegoId, zegoRoomIdFromPartyId } from '../utils/zego-ids';
import { isZegoNativeModuleLinked } from '../utils/zego-native';
import { ensureZegoMediaPermissions } from '../utils/zego-permissions';
import { setZegoCameraEnabled, setZegoMicEnabled } from '../utils/zego-media-control';
import ZegoRoomWebView, { type ZegoRoomWebViewHandle } from './ZegoRoomWebView';
import ZegoRoomControls from './ZegoRoomControls';
import type { ZegoPrebuiltAudioRoomProps } from '../types/zego-audio-room';

function ZegoPrebuiltAudioRoom({
  micEnabled: micEnabledProp = true,
  cameraEnabled: cameraEnabledProp = false,
  onMicChange,
  onCameraChange,
  onLeave,
  userId,
  audioOnly = false,
  ...roomProps
}: ZegoPrebuiltAudioRoomProps) {
  const nativeReady = isZegoNativeModuleLinked();
  const webViewRef = useRef<ZegoRoomWebViewHandle>(null);
  const [cameraEnabled, setCameraEnabled] = useState(cameraEnabledProp);
  const [permissionsReady, setPermissionsReady] = useState(false);
  const micEnabled = micEnabledProp;
  const zegoUserId = useMemo(() => sanitizeZegoId(userId, 'user'), [userId]);

  const NativeRoom = useMemo(() => {
    if (!nativeReady) return null;
    return require('./ZegoPrebuiltAudioRoomNative').default as React.ComponentType<ZegoPrebuiltAudioRoomProps>;
  }, [nativeReady]);

  useEffect(() => {
    let cancelled = false;
    void ensureZegoMediaPermissions()
      .then((granted) => {
        if (!cancelled) {
          if (!granted) {
            console.log('[ZegoPrebuiltAudioRoom] Microphone permission denied — room join may fail.');
          }
          setPermissionsReady(true);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          console.log('[ZegoPrebuiltAudioRoom] Permission request failed:', error);
          setPermissionsReady(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!nativeReady) {
      console.log(
        '[ZegoPrebuiltAudioRoom] Native Zego modules not linked — using WebView fallback. Rebuild the app after pod install.',
      );
    }
  }, [nativeReady]);

  const applyMic = useCallback((enabled: boolean) => {
    if (nativeReady) {
      setZegoMicEnabled(zegoUserId, enabled);
    } else {
      webViewRef.current?.setMicEnabled(enabled);
    }
  }, [nativeReady, zegoUserId]);

  const applyCamera = useCallback((enabled: boolean) => {
    if (nativeReady) {
      setZegoCameraEnabled(zegoUserId, enabled);
    } else {
      webViewRef.current?.setCameraEnabled(enabled);
    }
  }, [nativeReady, zegoUserId]);

  useEffect(() => {
    if (!permissionsReady || nativeReady) return;
    applyMic(micEnabled);
  }, [micEnabled, applyMic, permissionsReady, nativeReady]);

  useEffect(() => {
    if (!permissionsReady || nativeReady) return;
    applyCamera(cameraEnabled);
  }, [cameraEnabled, applyCamera, permissionsReady, nativeReady]);

  useEffect(() => {
    setCameraEnabled(cameraEnabledProp);
  }, [cameraEnabledProp]);

  const handleToggleMic = useCallback(() => {
    const next = !micEnabled;
    onMicChange?.(next);
    applyMic(next);
  }, [micEnabled, onMicChange, applyMic]);

  const handleToggleCamera = useCallback(() => {
    const next = !cameraEnabled;
    setCameraEnabled(next);
    onCameraChange?.(next);
    applyCamera(next);
  }, [cameraEnabled, onCameraChange, applyCamera]);

  const handleEnd = useCallback(() => {
    onLeave?.();
  }, [onLeave]);

  const onUserCountChangedRef = useRef(roomProps.onUserCountChanged);
  useEffect(() => {
    onUserCountChangedRef.current = roomProps.onUserCountChanged;
  }, [roomProps.onUserCountChanged]);

  const handleWebViewUserJoined = useCallback((users: { id: string; name: string }[]) => {
    const count = users.length;
    setTimeout(() => {
      onUserCountChangedRef.current?.(count);
    }, 0);
  }, []);

  return (
    <View style={[styles.wrap, audioOnly && styles.audioOnlyWrap, roomProps.style]}>
      <View style={audioOnly ? styles.audioOnlyMedia : styles.mediaArea}>
        {!permissionsReady ? null : NativeRoom ? (
          <NativeRoom
            {...roomProps}
            userId={zegoUserId}
            micEnabled={micEnabled}
            cameraEnabled={cameraEnabled}
            onLeave={onLeave}
            style={styles.mediaFill}
          />
        ) : (
          <ZegoRoomWebView
            ref={webViewRef}
            roomId={zegoRoomIdFromPartyId(roomProps.roomId)}
            userId={zegoUserId}
            userName={sanitizeZegoId(roomProps.userName, 'Guest')}
            scenario="audio_room"
            role={roomProps.role}
            enableAudio={micEnabled}
            enableVideo={cameraEnabled}
            showFullUI={!audioOnly}
            style={styles.mediaFill}
            onUserJoined={handleWebViewUserJoined}
          />
        )}
      </View>
      {!audioOnly && (
        <ZegoRoomControls
          micEnabled={micEnabled}
          cameraEnabled={cameraEnabled}
          showCamera={false}
          onToggleMic={handleToggleMic}
          onToggleCamera={handleToggleCamera}
          onEnd={handleEnd}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#0B0B1A',
  },
  audioOnlyWrap: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
    overflow: 'hidden',
    left: -9999,
  },
  audioOnlyMedia: {
    width: 1,
    height: 1,
  },
  mediaArea: {
    flex: 1,
    minHeight: 200,
  },
  mediaFill: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
});

export default React.memo(ZegoPrebuiltAudioRoom);
