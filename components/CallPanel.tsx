import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Modal, Animated,
  Dimensions,Image
} from 'react-native';
import { LinearGradient } from 'react-native-linear-gradient';
import {
  Video, Phone, PhoneOff, Mic, MicOff, X, Plus,
  Volume2, VolumeX, Gift, Wifi,
} from 'lucide-react-native';
import Colors from '../constants/colors';
import LevelBadge from '../components/LevelBadge';
import { User } from '../types';
import { useZegoCloud } from '../providers/ZegoCloudProvider';

const { width } = Dimensions.get('window');

interface CallParticipant {
  user: User;
  isMuted: boolean;
  isVideoOn: boolean;
  isSpeaking: boolean;
}

interface CallPanelProps {
  visible: boolean;
  onClose: () => void;
  callType: 'video' | 'audio';
  participants: CallParticipant[];
  onUserTap?: (user: User) => void;
  onGiftTap?: (user: User) => void;
}

const CIRCLE_SIZE = width * 0.28;
const SMALL_CIRCLE = width * 0.22;

function CallPanel({ visible, onClose, callType, participants, onUserTap, onGiftTap }: CallPanelProps) {
  const [isSelfMuted, setIsSelfMuted] = useState<boolean>(false);
  const [isSelfVideoOn, setIsSelfVideoOn] = useState<boolean>(callType === 'video');
  const [isSpeakerOn, setIsSpeakerOn] = useState<boolean>(true);
  const [callDuration, setCallDuration] = useState<number>(0);
  const slideAnim = useRef(new Animated.Value(0)).current;
  const pulseAnims = useRef<Animated.Value[]>(
    Array.from({ length: 4 }, () => new Animated.Value(1))
  ).current;
  const durationTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const { isConfigured, joinRoom, leaveRoom } = useZegoCloud();

  useEffect(() => {
    if (visible) {
      setCallDuration(0);
      Animated.spring(slideAnim, {
        toValue: 1,
        useNativeDriver: true,
        tension: 60,
        friction: 12,
      }).start();
      const roomId = `call_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      if (isConfigured) {
        joinRoom(roomId, callType === 'video' ? 'video_call' : 'audio_call', 'host');
        console.log('[CallPanel] ZegoCloud call room joined:', roomId);
      }
      durationTimer.current = setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);
    } else {
      slideAnim.setValue(0);
      if (durationTimer.current) {
        clearInterval(durationTimer.current);
        durationTimer.current = null;
      }
      leaveRoom();
    }
    return () => {
      if (durationTimer.current) clearInterval(durationTimer.current);
    };
  }, [visible, slideAnim, isConfigured, callType, joinRoom, leaveRoom]);

  useEffect(() => {
    const animations = pulseAnims.map((anim, idx) => {
      const speakingParticipant = participants[idx];
      if (speakingParticipant?.isSpeaking) {
        return Animated.loop(
          Animated.sequence([
            Animated.timing(anim, { toValue: 1.08, duration: 600, useNativeDriver: true }),
            Animated.timing(anim, { toValue: 1, duration: 600, useNativeDriver: true }),
          ])
        );
      }
      anim.setValue(1);
      return null;
    });

    animations.forEach(a => a?.start());
    return () => animations.forEach(a => a?.stop());
  }, [participants, pulseAnims]);

  const getPositions = useCallback((count: number) => {
    if (count <= 1) {
      return [{ top: '30%' as const, left: '50%' as const, size: CIRCLE_SIZE, translateX: -CIRCLE_SIZE / 2 }];
    }
    if (count === 2) {
      return [
        { top: '22%' as const, left: '28%' as const, size: CIRCLE_SIZE, translateX: -CIRCLE_SIZE / 2 },
        { top: '22%' as const, left: '72%' as const, size: CIRCLE_SIZE, translateX: -CIRCLE_SIZE / 2 },
      ];
    }
    if (count === 3) {
      return [
        { top: '15%' as const, left: '50%' as const, size: CIRCLE_SIZE, translateX: -CIRCLE_SIZE / 2 },
        { top: '42%' as const, left: '28%' as const, size: SMALL_CIRCLE, translateX: -SMALL_CIRCLE / 2 },
        { top: '42%' as const, left: '72%' as const, size: SMALL_CIRCLE, translateX: -SMALL_CIRCLE / 2 },
      ];
    }
    return [
      { top: '12%' as const, left: '28%' as const, size: CIRCLE_SIZE, translateX: -CIRCLE_SIZE / 2 },
      { top: '12%' as const, left: '72%' as const, size: CIRCLE_SIZE, translateX: -CIRCLE_SIZE / 2 },
      { top: '42%' as const, left: '28%' as const, size: SMALL_CIRCLE, translateX: -SMALL_CIRCLE / 2 },
      { top: '42%' as const, left: '72%' as const, size: SMALL_CIRCLE, translateX: -SMALL_CIRCLE / 2 },
    ];
  }, []);

  const emptySlotCount = Math.max(0, 4 - participants.length);
  const positions = getPositions(4);

  const renderParticipant = (participant: CallParticipant, index: number) => {
    const pos = positions[index];
    if (!pos) return null;
    const size = pos.size;
    const borderColor = participant.isSpeaking ? '#34C759' : 'rgba(123,97,255,0.6)';
    const pulseAnim = pulseAnims[index];

    return (
      <Animated.View
        key={participant.user.id}
        style={[
          styles.participantSlot,
          {
            top: pos.top,
            left: pos.left,
            transform: [{ translateX: pos.translateX }, { scale: pulseAnim }],
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => onUserTap?.(participant.user)}
          style={[
            styles.participantCircle,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              borderColor,
              borderWidth: participant.isSpeaking ? 3 : 2,
            },
          ]}
        >
          {callType === 'video' && participant.isVideoOn ? (
            <Image
              source={{ uri: participant.user.avatar }}
              style={[styles.participantVideo, { borderRadius: size / 2 - 3 }]}
            />
          ) : (
            <LinearGradient
              colors={['#1E1045', '#2A1260']}
              style={[styles.participantAudioBg, { borderRadius: size / 2 - 3 }]}
            >
              <Image
                source={{ uri: participant.user.avatar }}
                style={[styles.participantAvatar, { width: size * 0.55, height: size * 0.55, borderRadius: size * 0.275 }]}
              />
            </LinearGradient>
          )}
          {participant.isMuted && (
            <View style={styles.mutedBadge}>
              <MicOff size={10} color="#FF3B30" />
            </View>
          )}
          <TouchableOpacity
            style={styles.participantGiftBtn}
            onPress={() => onGiftTap?.(participant.user)}
          >
            <Gift size={10} color="#FFF" />
          </TouchableOpacity>
        </TouchableOpacity>
        <Text style={styles.participantName} numberOfLines={1}>
          {participant.user.name.split(' ')[0]}
        </Text>
        <LevelBadge level={participant.user.level} size="tiny" />
      </Animated.View>
    );
  };

  const renderEmptySlot = (index: number) => {
    const slotIndex = participants.length + index;
    const pos = positions[slotIndex];
    if (!pos) return null;
    const size = pos.size;

    return (
      <View
        key={`empty_${index}`}
        style={[
          styles.participantSlot,
          {
            top: pos.top,
            left: pos.left,
            transform: [{ translateX: pos.translateX }],
          },
        ]}
      >
        <View
          style={[
            styles.emptyCircle,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
            },
          ]}
        >
          <Plus size={24} color={Colors.textMuted} />
        </View>
        <Text style={styles.emptyText}>Join</Text>
      </View>
    );
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <Animated.View
          style={[
            styles.panel,
            {
              opacity: slideAnim,
              transform: [{
                translateY: slideAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [60, 0],
                }),
              }],
            },
          ]}
        >
          <LinearGradient
            colors={['#1A0A30', '#0D0D2B', '#0B0B1A']}
            style={styles.panelGradient}
          >
            <View style={styles.header}>
              <View style={styles.headerLeft}>
                <View style={[styles.callTypeBadge, callType === 'video' ? styles.videoBadge : styles.audioBadge]}>
                  {callType === 'video' ? (
                    <Video size={14} color="#FFF" />
                  ) : (
                    <Phone size={14} color="#FFF" />
                  )}
                  <Text style={styles.callTypeText}>
                    {callType === 'video' ? 'Video Call' : 'Audio Call'}
                  </Text>
                </View>
                <View style={styles.participantCountBadge}>
                  <Text style={styles.participantCountText}>
                    {participants.length}/4
                  </Text>
                </View>
              </View>
              <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
                <X size={18} color="#FFF" />
              </TouchableOpacity>
            </View>

            <View style={styles.callTimer}>
              <View style={styles.liveCallDot} />
              <Text style={styles.callTimerText}>
                {callDuration > 0 ? `${Math.floor(callDuration / 60).toString().padStart(2, '0')}:${(callDuration % 60).toString().padStart(2, '0')}` : 'Live Call'}
              </Text>
              {isConfigured && (
                <View style={styles.zegoConnectedBadge}>
                  <Wifi size={10} color="#34C759" />
                  <Text style={styles.zegoConnectedText}>ZegoCloud</Text>
                </View>
              )}
            </View>

            <View style={styles.participantsArea}>
              {participants.map((p, i) => renderParticipant(p, i))}
              {Array.from({ length: emptySlotCount }, (_, i) => renderEmptySlot(i))}

              {participants.length >= 2 && (
                <View style={styles.connectLine}>
                  <View style={styles.connectDot} />
                  <View style={styles.connectDash} />
                  <View style={styles.connectDot} />
                </View>
              )}
            </View>

            <View style={styles.controls}>
              <TouchableOpacity
                style={[styles.controlBtn, isSelfMuted && styles.controlBtnActive]}
                onPress={() => setIsSelfMuted(!isSelfMuted)}
              >
                {isSelfMuted ? (
                  <MicOff size={22} color="#FF3B30" />
                ) : (
                  <Mic size={22} color="#FFF" />
                )}
                <Text style={styles.controlLabel}>
                  {isSelfMuted ? 'Unmute' : 'Mute'}
                </Text>
              </TouchableOpacity>

              {callType === 'video' && (
                <TouchableOpacity
                  style={[styles.controlBtn, !isSelfVideoOn && styles.controlBtnActive]}
                  onPress={() => setIsSelfVideoOn(!isSelfVideoOn)}
                >
                  <Video size={22} color={isSelfVideoOn ? '#FFF' : '#FF3B30'} />
                  <Text style={styles.controlLabel}>
                    {isSelfVideoOn ? 'Cam Off' : 'Cam On'}
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[styles.controlBtn, !isSpeakerOn && styles.controlBtnActive]}
                onPress={() => setIsSpeakerOn(!isSpeakerOn)}
              >
                {isSpeakerOn ? (
                  <Volume2 size={22} color="#FFF" />
                ) : (
                  <VolumeX size={22} color="#FF3B30" />
                )}
                <Text style={styles.controlLabel}>
                  {isSpeakerOn ? 'Speaker' : 'Muted'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.endCallBtn}
                onPress={onClose}
              >
                <PhoneOff size={22} color="#FFF" />
                <Text style={styles.endCallLabel}>End</Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        </Animated.View>
      </View>
    </Modal>
  );
}

export default React.memo(CallPanel);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  panel: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 24,
    overflow: 'hidden',
    elevation: 20,
    shadowColor: '#7B61FF',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
  },
  panelGradient: {
    paddingTop: 20,
    paddingBottom: 24,
    paddingHorizontal: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  callTypeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  videoBadge: {
    backgroundColor: 'rgba(10,132,255,0.3)',
    borderWidth: 1,
    borderColor: 'rgba(10,132,255,0.5)',
  },
  audioBadge: {
    backgroundColor: 'rgba(52,199,89,0.3)',
    borderWidth: 1,
    borderColor: 'rgba(52,199,89,0.5)',
  },
  callTypeText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700' as const,
  },
  participantCountBadge: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  participantCountText: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '600' as const,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  callTimer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 8,
  },
  liveCallDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#34C759',
  },
  callTimerText: {
    color: '#34C759',
    fontSize: 13,
    fontWeight: '600' as const,
    fontVariant: ['tabular-nums'] as any,
  },
  zegoConnectedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(52,199,89,0.12)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginLeft: 8,
  },
  zegoConnectedText: {
    color: '#34C759',
    fontSize: 9,
    fontWeight: '700' as const,
  },
  participantsArea: {
    height: width * 0.75,
    position: 'relative',
    marginBottom: 16,
  },
  participantSlot: {
    position: 'absolute',
    alignItems: 'center',
    gap: 4,
  },
  participantCircle: {
    overflow: 'hidden',
    elevation: 8,
    shadowColor: '#7B61FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  participantVideo: {
    width: '100%',
    height: '100%',
  },
  participantAudioBg: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  participantAvatar: {
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  mutedBadge: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,59,48,0.5)',
  },
  participantGiftBtn: {
    position: 'absolute',
    bottom: 4,
    left: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FF2D55',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#0B0B1A',
  },
  participantName: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '600' as const,
    maxWidth: CIRCLE_SIZE,
    textAlign: 'center',
  },
  emptyCircle: {
    borderWidth: 2,
    borderColor: Colors.darkBorder,
    borderStyle: 'dashed',
    backgroundColor: 'rgba(255,255,255,0.04)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    color: Colors.textMuted,
    fontSize: 11,
  },
  connectLine: {
    position: 'absolute',
    top: '30%',
    left: '38%',
    right: '38%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  connectDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(123,97,255,0.5)',
  },
  connectDash: {
    flex: 1,
    height: 1.5,
    backgroundColor: 'rgba(123,97,255,0.25)',
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  controlBtn: {
    alignItems: 'center',
    gap: 4,
    padding: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    minWidth: 64,
  },
  controlBtnActive: {
    backgroundColor: 'rgba(255,59,48,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,59,48,0.3)',
  },
  controlLabel: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: '600' as const,
  },
  endCallBtn: {
    alignItems: 'center',
    gap: 4,
    padding: 12,
    borderRadius: 16,
    backgroundColor: '#FF3B30',
    minWidth: 64,
  },
  endCallLabel: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '700' as const,
  },
});
