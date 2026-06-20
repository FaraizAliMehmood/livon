import React, { useCallback, useRef, useState, useEffect, useImperativeHandle, forwardRef } from 'react';
import { View, StyleSheet, Animated, Text, TouchableOpacity, Platform } from 'react-native';
import { WebView } from 'react-native-webview';
import type { WebViewMessageEvent } from 'react-native-webview';
import { Wifi, WifiOff, RefreshCw } from 'lucide-react-native';
import { LinearGradient } from 'react-native-linear-gradient';
import { generateZegoWebViewHTML, ZegoScenario } from '../utils/zego-config';
import { buildZegoWebViewControlScript } from '../utils/zego-media-control';
import { useZegoCloud } from '../providers/ZegoCloudProvider';
import Colors from '../constants/colors';

interface ZegoRoomWebViewProps {
  roomId: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  scenario: ZegoScenario;
  role: 'host' | 'audience' | 'cohost';
  maxSeats?: number;
  enableVideo?: boolean;
  enableAudio?: boolean;
  showFullUI?: boolean;
  onJoined?: (roomId: string) => void;
  onLeft?: (roomId: string) => void;
  onUserJoined?: (users: { id: string; name: string }[]) => void;
  onUserLeft?: (users: { id: string; name: string }[]) => void;
  onError?: (message: string) => void;
  style?: object;
  visible?: boolean;
}

interface ZegoMessage {
  type: string;
  data: {
    roomId?: string;
    userId?: string;
    message?: string;
    users?: { id: string; name: string }[];
    type?: string;
  };
}

export interface ZegoRoomWebViewHandle {
  setMicEnabled: (enabled: boolean) => void;
  setCameraEnabled: (enabled: boolean) => void;
}

const ZegoRoomWebView = forwardRef<ZegoRoomWebViewHandle, ZegoRoomWebViewProps>(function ZegoRoomWebView({
  roomId,
  userId,
  userName,
  userAvatar,
  scenario,
  role,
  maxSeats = 9,
  enableVideo = true,
  enableAudio = true,
  showFullUI = false,
  onJoined,
  onLeft,
  onUserJoined,
  onUserLeft,
  onError,
  style,
  visible = true,
}, ref) {
  const { config, isConfigured } = useZegoCloud();
  const webViewRef = useRef<WebView>(null);
  const [connectionStatus, setConnectionStatus] = useState<'loading' | 'connected' | 'error' | 'disconnected'>('loading');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const statusAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (connectionStatus === 'loading') {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.1, duration: 800, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    }
  }, [connectionStatus, pulseAnim]);

  useEffect(() => {
    if (connectionStatus === 'connected') {
      Animated.sequence([
        Animated.timing(statusAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.delay(2000),
        Animated.timing(statusAnim, { toValue: 0, duration: 500, useNativeDriver: true }),
      ]).start();
    }
  }, [connectionStatus, statusAnim]);

  const handleMessage = useCallback((event: WebViewMessageEvent) => {
    try {
      const msg: ZegoMessage = JSON.parse(event.nativeEvent.data);
      console.log('[ZegoRoomWebView] Message:', msg.type, JSON.stringify(msg.data));

      switch (msg.type) {
        case 'loading':
          setConnectionStatus('loading');
          break;
        case 'connected':
        case 'joined':
          setConnectionStatus('connected');
          if (msg.data.roomId) onJoined?.(msg.data.roomId);
          break;
        case 'left':
          setConnectionStatus('disconnected');
          if (msg.data.roomId) onLeft?.(msg.data.roomId);
          break;
        case 'userJoined':
          if (msg.data.users) onUserJoined?.(msg.data.users);
          break;
        case 'userLeft':
          if (msg.data.users) onUserLeft?.(msg.data.users);
          break;
        case 'error':
          setConnectionStatus('error');
          setErrorMessage(msg.data.message ?? 'Connection failed');
          onError?.(msg.data.message ?? 'Connection failed');
          break;
        default:
          console.log('[ZegoRoomWebView] Unknown message type:', msg.type);
      }
    } catch (e) {
      console.log('[ZegoRoomWebView] Message parse error:', e);
    }
  }, [onJoined, onLeft, onUserJoined, onUserLeft, onError]);

  const handleRetry = useCallback(() => {
    setConnectionStatus('loading');
    setErrorMessage('');
    webViewRef.current?.reload();
  }, []);

  useImperativeHandle(ref, () => ({
    setMicEnabled: (enabled: boolean) => {
      webViewRef.current?.injectJavaScript(buildZegoWebViewControlScript('mic', enabled));
    },
    setCameraEnabled: (enabled: boolean) => {
      webViewRef.current?.injectJavaScript(buildZegoWebViewControlScript('camera', enabled));
    },
  }), []);

  if (!visible) return null;

  if (!isConfigured) {
    return (
      <View style={[styles.container, style]}>
        <LinearGradient colors={['#1A0A30', '#0D0D2B', '#0B0B1A']} style={styles.notConfigured}>
          <WifiOff size={32} color={Colors.textMuted} />
          <Text style={styles.notConfiguredTitle}>ZegoCloud Not Configured</Text>
          <Text style={styles.notConfiguredText}>
            Set up your ZegoCloud App ID and App Sign in the Admin Panel to enable real-time communication.
          </Text>
        </LinearGradient>
      </View>
    );
  }

  if (Platform.OS === 'web') {
    return (
      <View style={[styles.container, style]}>
        <LinearGradient colors={['#1A0A30', '#0D0D2B', '#0B0B1A']} style={styles.webFallback}>
          <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
            <View style={styles.webFallbackIcon}>
              <Wifi size={28} color="#34C759" />
            </View>
          </Animated.View>
          <Text style={styles.webFallbackTitle}>ZegoCloud Active</Text>
          <Text style={styles.webFallbackText}>
            Room: {roomId}
          </Text>
          <View style={styles.webStatusRow}>
            <View style={styles.webStatusDot} />
            <Text style={styles.webStatusText}>
              {scenario === 'audio_room' ? 'Audio Room' :
               scenario === 'live_streaming' ? 'Live Stream' :
               scenario === 'pk_battle' ? 'PK Battle' :
               scenario === 'video_call' ? 'Video Call' : 'Audio Call'} Connected
            </Text>
          </View>
        </LinearGradient>
      </View>
    );
  }

  const html = generateZegoWebViewHTML({
    appId: config.appId,
    appSign: config.appSign,
    serverUrl: config.serverUrl,
    roomId,
    userId,
    userName,
    userAvatar,
    scenario,
    role,
    maxSeats,
    enableVideo,
    enableAudio,
    showFullUI,
    sdkUrls: Platform.OS === 'android'
      ? [
          'file:///android_asset/zego/zego-uikit-prebuilt.js',
          'https://unpkg.com/@zegocloud/zego-uikit-prebuilt@2.14.0/zego-uikit-prebuilt.js',
          'https://cdn.jsdelivr.net/npm/@zegocloud/zego-uikit-prebuilt@2.14.0/zego-uikit-prebuilt.js',
        ]
      : [
          'https://unpkg.com/@zegocloud/zego-uikit-prebuilt@2.14.0/zego-uikit-prebuilt.js',
          'https://cdn.jsdelivr.net/npm/@zegocloud/zego-uikit-prebuilt@2.14.0/zego-uikit-prebuilt.js',
        ],
  });

  return (
    <View style={[styles.container, style]}>
      <WebView
        ref={webViewRef}
        source={{ html, baseUrl: Platform.OS === 'android' ? 'file:///android_asset/zego/' : undefined }}
        style={styles.webview}
        javaScriptEnabled
        domStorageEnabled
        mediaPlaybackRequiresUserAction={false}
        allowsInlineMediaPlayback
        allowsFullscreenVideo
        mediaCapturePermissionGrantType="grant"
        originWhitelist={['*']}
        mixedContentMode="always"
        allowFileAccess
        allowFileAccessFromFileURLs
        allowUniversalAccessFromFileURLs
        onPermissionRequest={(event) => {
          event.grant(event.resources);
        }}
        onMessage={handleMessage}
        onError={(e) => {
          console.log('[ZegoRoomWebView] WebView error:', e.nativeEvent);
          setConnectionStatus('error');
          setErrorMessage('WebView failed to load');
        }}
        onHttpError={(e) => {
          console.log('[ZegoRoomWebView] HTTP error:', e.nativeEvent.statusCode);
        }}
      />

      <Animated.View
        style={[
          styles.statusBanner,
          {
            opacity: statusAnim,
            transform: [{ translateY: statusAnim.interpolate({ inputRange: [0, 1], outputRange: [-40, 0] }) }],
          },
        ]}
        pointerEvents="none"
      >
        <LinearGradient colors={['rgba(52,199,89,0.9)', 'rgba(52,199,89,0.7)']} style={styles.statusBannerGrad}>
          <Wifi size={14} color="#FFF" />
          <Text style={styles.statusBannerText}>Connected to Room</Text>
        </LinearGradient>
      </Animated.View>

      {connectionStatus === 'error' && (
        <View style={styles.errorOverlay}>
          <LinearGradient colors={['#1A0A30', '#0D0D2B']} style={styles.errorContent}>
            <Text style={styles.errorIcon}>⚠️</Text>
            <Text style={styles.errorTitle}>Connection Issue</Text>
            <Text style={styles.errorMsg}>{errorMessage}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={handleRetry} activeOpacity={0.8}>
              <LinearGradient colors={['#FF2D55', '#FF4757']} style={styles.retryBtnGrad}>
                <RefreshCw size={16} color="#FFF" />
                <Text style={styles.retryBtnText}>Retry Connection</Text>
              </LinearGradient>
            </TouchableOpacity>
          </LinearGradient>
        </View>
      )}
    </View>
  );
});

export default React.memo(ZegoRoomWebView);

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    borderRadius: 12,
    backgroundColor: '#0B0B1A',
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  notConfigured: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  notConfiguredTitle: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700' as const,
    textAlign: 'center' as const,
  },
  notConfiguredText: {
    color: Colors.textMuted,
    fontSize: 13,
    textAlign: 'center' as const,
    lineHeight: 20,
  },
  webFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  webFallbackIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(52,199,89,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(52,199,89,0.3)',
  },
  webFallbackTitle: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700' as const,
  },
  webFallbackText: {
    color: Colors.textSecondary,
    fontSize: 12,
  },
  webStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  webStatusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#34C759',
  },
  webStatusText: {
    color: '#34C759',
    fontSize: 12,
    fontWeight: '600' as const,
  },
  statusBanner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 50,
  },
  statusBannerGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  statusBannerText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '600' as const,
  },
  errorOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 100,
  },
  errorContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 12,
  },
  errorIcon: {
    fontSize: 48,
  },
  errorTitle: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '700' as const,
  },
  errorMsg: {
    color: Colors.textMuted,
    fontSize: 13,
    textAlign: 'center' as const,
    lineHeight: 20,
    marginBottom: 8,
  },
  retryBtn: {
    borderRadius: 24,
    overflow: 'hidden',
  },
  retryBtnGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 24,
  },
  retryBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700' as const,
  },
});
