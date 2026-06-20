import React, { useCallback, useRef, useState, useEffect } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, Modal, Animated, Platform,Image } from 'react-native';
import { WebView } from 'react-native-webview';
import type { WebViewMessageEvent } from 'react-native-webview';
import { Phone, PhoneOff, Video, Mic, MicOff, X, Wifi } from 'lucide-react-native';
import { LinearGradient } from 'react-native-linear-gradient';
import { generateZegoCallHTML } from '../utils/zego-config';
import { useZegoCloud } from '../providers/ZegoCloudProvider';
import Colors from '../constants/colors';
import { User } from '../types';

interface ZegoCallViewProps {
  visible: boolean;
  onClose: () => void;
  callType: 'video' | 'audio';
  targetUser?: User | null;
  currentUserId: string;
  currentUserName: string;
}

interface CallMessage {
  type: string;
  data: {
    roomId?: string;
    message?: string;
    type?: string;
  };
}

function ZegoCallView({
  visible,
  onClose,
  callType,
  targetUser,
  currentUserId,
  currentUserName,
}: ZegoCallViewProps) {
  const { config, isConfigured } = useZegoCloud();
  const webViewRef = useRef<WebView>(null);
  const [callStatus, setCallStatus] = useState<'connecting' | 'active' | 'ended' | 'error'>('connecting');
  const [callDuration, setCallDuration] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isVideoOn, setIsVideoOn] = useState<boolean>(callType === 'video');
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;
  const durationRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (visible) {
      setCallStatus('connecting');
      setCallDuration(0);
      setIsMuted(false);
      setIsVideoOn(callType === 'video');
      Animated.spring(slideAnim, { toValue: 1, useNativeDriver: true, tension: 60, friction: 12 }).start();
    } else {
      slideAnim.setValue(0);
      if (durationRef.current) clearInterval(durationRef.current);
    }
  }, [visible, callType, slideAnim]);

  useEffect(() => {
    if (callStatus === 'connecting') {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.15, duration: 800, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    }
  }, [callStatus, pulseAnim]);

  useEffect(() => {
    if (callStatus === 'active') {
      durationRef.current = setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);
      return () => {
        if (durationRef.current) clearInterval(durationRef.current);
      };
    }
  }, [callStatus]);

  const formatDuration = useCallback((seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }, []);

  const handleMessage = useCallback((event: WebViewMessageEvent) => {
    try {
      const msg: CallMessage = JSON.parse(event.nativeEvent.data);
      console.log('[ZegoCallView] Message:', msg.type, JSON.stringify(msg.data));

      switch (msg.type) {
        case 'callStarted':
          setCallStatus('active');
          break;
        case 'callEnded':
          setCallStatus('ended');
          setTimeout(() => onClose(), 500);
          break;
        case 'error':
          setCallStatus('error');
          console.log('[ZegoCallView] Error:', msg.data.message);
          break;
      }
    } catch (e) {
      console.log('[ZegoCallView] Message parse error:', e);
    }
  }, [onClose]);

  const handleEndCall = useCallback(() => {
    setCallStatus('ended');
    if (durationRef.current) clearInterval(durationRef.current);
    onClose();
  }, [onClose]);

  const roomId = `call_${currentUserId}_${targetUser?.id ?? 'unknown'}_${Date.now()}`;

  const renderNativeCallUI = () => (
    <View style={styles.nativeCallContainer}>
      <LinearGradient
        colors={callType === 'video' ? ['#0A1628', '#0D0D2B', '#1A0A30'] : ['#1A0A30', '#0D0D2B', '#0B0B1A']}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.callTopBar}>
        <View style={styles.callStatusRow}>
          {callStatus === 'connecting' && (
            <>
              <View style={styles.connectingDot} />
              <Text style={styles.callStatusText}>Connecting...</Text>
            </>
          )}
          {callStatus === 'active' && (
            <>
              <View style={styles.activeDot} />
              <Text style={styles.callDurationText}>{formatDuration(callDuration)}</Text>
            </>
          )}
        </View>
        <View style={styles.callTypeBadge}>
          {callType === 'video' ? <Video size={12} color="#FFF" /> : <Phone size={12} color="#FFF" />}
          <Text style={styles.callTypeLabel}>{callType === 'video' ? 'Video' : 'Audio'}</Text>
        </View>
      </View>

      <View style={styles.callCenter}>
        <Animated.View style={[styles.avatarRingOuter, { transform: [{ scale: callStatus === 'connecting' ? pulseAnim : 1 }] }]}>
          <LinearGradient
            colors={callType === 'video' ? ['#0A84FF', '#5AC8FA'] : ['#34C759', '#30D5C8']}
            style={styles.avatarRingGrad}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          />
        </Animated.View>
        <View style={styles.avatarWrap}>
          {targetUser?.avatar ? (
            <Image source={{ uri: targetUser.avatar }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Phone size={32} color={Colors.textMuted} />
            </View>
          )}
        </View>
        <Text style={styles.calleeName}>{targetUser?.name ?? 'Unknown User'}</Text>
        {targetUser?.level !== undefined && (
          <View style={styles.calleeLevelBadge}>
            <Text style={styles.calleeLevelText}>Lv.{targetUser.level}</Text>
          </View>
        )}
        {callStatus === 'connecting' && (
          <Text style={styles.callSubtext}>
            {callType === 'video' ? 'Starting video call...' : 'Starting audio call...'}
          </Text>
        )}
      </View>

      {isConfigured && Platform.OS !== 'web' && callStatus !== 'error' && (
        <View style={styles.zegoWebViewContainer}>
          <WebView
            ref={webViewRef}
            source={{
              html: generateZegoCallHTML({
                appId: config.appId,
                appSign: config.appSign,
                roomId,
                userId: currentUserId,
                userName: currentUserName,
                callType,
              }),
            }}
            style={styles.hiddenWebView}
            javaScriptEnabled
            domStorageEnabled
            mediaPlaybackRequiresUserAction={false}
            allowsInlineMediaPlayback
            onMessage={handleMessage}
            onError={() => {
              console.log('[ZegoCallView] WebView error');
              setCallStatus('error');
            }}
          />
        </View>
      )}

      {!isConfigured && (
        <View style={styles.zegoNotice}>
          <Wifi size={14} color={Colors.textMuted} />
          <Text style={styles.zegoNoticeText}>ZegoCloud not configured</Text>
        </View>
      )}

      <View style={styles.callControls}>
        <TouchableOpacity
          style={[styles.controlBtn, isMuted && styles.controlBtnActive]}
          onPress={() => setIsMuted(!isMuted)}
          activeOpacity={0.7}
        >
          {isMuted ? <MicOff size={22} color="#FF3B30" /> : <Mic size={22} color="#FFF" />}
          <Text style={[styles.controlLabel, isMuted && { color: '#FF3B30' }]}>
            {isMuted ? 'Unmute' : 'Mute'}
          </Text>
        </TouchableOpacity>

        {callType === 'video' && (
          <TouchableOpacity
            style={[styles.controlBtn, !isVideoOn && styles.controlBtnActive]}
            onPress={() => setIsVideoOn(!isVideoOn)}
            activeOpacity={0.7}
          >
            {isVideoOn ? <Video size={22} color="#FFF" /> : <Video size={22} color="#FF3B30" />}
            <Text style={[styles.controlLabel, !isVideoOn && { color: '#FF3B30' }]}>
              {isVideoOn ? 'Cam Off' : 'Cam On'}
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity style={styles.endCallBtn} onPress={handleEndCall} activeOpacity={0.7}>
          <PhoneOff size={22} color="#FFF" />
          <Text style={styles.endCallLabel}>End</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleEndCall}
      statusBarTranslucent
    >
      <Animated.View
        style={[
          styles.overlay,
          {
            opacity: slideAnim,
            transform: [{
              translateY: slideAnim.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }),
            }],
          },
        ]}
      >
        <TouchableOpacity style={styles.closeArea} onPress={handleEndCall} activeOpacity={1}>
          <View style={styles.closeBtnTop}>
            <X size={20} color="#FFF" />
          </View>
        </TouchableOpacity>
        {renderNativeCallUI()}
      </Animated.View>
    </Modal>
  );
}

export default React.memo(ZegoCallView);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
  },
  closeArea: {
    position: 'absolute',
    top: 50,
    right: 16,
    zIndex: 100,
  },
  closeBtnTop: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nativeCallContainer: {
    flex: 1,
    justifyContent: 'space-between',
    paddingTop: 80,
    paddingBottom: 60,
  },
  callTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    marginBottom: 20,
  },
  callStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  connectingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FF9500',
  },
  activeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#34C759',
  },
  callStatusText: {
    color: '#FF9500',
    fontSize: 14,
    fontWeight: '600' as const,
  },
  callDurationText: {
    color: '#34C759',
    fontSize: 16,
    fontWeight: '700' as const,
    fontVariant: ['tabular-nums'] as any,
  },
  callTypeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  callTypeLabel: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '600' as const,
  },
  callCenter: {
    alignItems: 'center',
    gap: 12,
  },
  avatarRingOuter: {
    width: 140,
    height: 140,
    borderRadius: 70,
    position: 'absolute',
  },
  avatarRingGrad: {
    width: 140,
    height: 140,
    borderRadius: 70,
    opacity: 0.3,
  },
  avatarWrap: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.15)',
    overflow: 'hidden',
  },
  avatar: {
    width: '100%',
    height: '100%',
  },
  avatarPlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: Colors.darkCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calleeName: {
    color: '#FFF',
    fontSize: 22,
    fontWeight: '700' as const,
    marginTop: 8,
  },
  calleeLevelBadge: {
    backgroundColor: 'rgba(123,97,255,0.25)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  calleeLevelText: {
    color: '#A594FF',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  callSubtext: {
    color: Colors.textMuted,
    fontSize: 13,
    marginTop: 4,
  },
  zegoWebViewContainer: {
    width: 1,
    height: 1,
    opacity: 0,
    position: 'absolute',
  },
  hiddenWebView: {
    width: 1,
    height: 1,
    opacity: 0,
  },
  zegoNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  zegoNoticeText: {
    color: Colors.textMuted,
    fontSize: 11,
  },
  callControls: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 20,
    paddingHorizontal: 24,
  },
  controlBtn: {
    alignItems: 'center',
    gap: 6,
    padding: 16,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
    minWidth: 72,
  },
  controlBtnActive: {
    backgroundColor: 'rgba(255,59,48,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,59,48,0.3)',
  },
  controlLabel: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '600' as const,
  },
  endCallBtn: {
    alignItems: 'center',
    gap: 6,
    padding: 16,
    borderRadius: 20,
    backgroundColor: '#FF3B30',
    minWidth: 72,
  },
  endCallLabel: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700' as const,
  },
});
