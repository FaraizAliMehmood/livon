import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  Animated,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { LinearGradient } from 'react-native-linear-gradient';
import { X, LogIn, Hash, Mic, Video as VideoIcon } from 'lucide-react-native';
import Colors from '@/constants/colors';
import { fetchPartyRoom } from '@/lib/api';
import type { ApiPartyRoom } from '@/lib/api';

const OBJECT_ID_RE = /^[a-fA-F0-9]{24}$/;

interface JoinConferenceModalProps {
  visible: boolean;
  initialRoomId?: string;
  onClose: () => void;
  onJoin: (roomId: string) => void;
}

export default function JoinConferenceModal({
  visible,
  initialRoomId = '',
  onClose,
  onJoin,
}: JoinConferenceModalProps) {
  const [roomId, setRoomId] = useState(initialRoomId);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<ApiPartyRoom | null>(null);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;

  useEffect(() => {
    if (visible) {
      setRoomId(initialRoomId);
      setError('');
      setPreview(null);
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 260, useNativeDriver: true }),
        Animated.spring(scaleAnim, { toValue: 1, friction: 7, tension: 90, useNativeDriver: true }),
      ]).start();
    } else {
      fadeAnim.setValue(0);
      scaleAnim.setValue(0.9);
    }
  }, [visible, initialRoomId, fadeAnim, scaleAnim]);

  const handleLookup = useCallback(async (id: string) => {
    const trimmed = id.trim();
    if (!OBJECT_ID_RE.test(trimmed)) {
      setPreview(null);
      return null;
    }

    try {
      const room = await fetchPartyRoom(trimmed);
      if (room.status !== 'active') {
        setPreview(null);
        return { error: 'This room has ended' };
      }
      setPreview(room);
      return { room };
    } catch {
      setPreview(null);
      return { error: 'Party room not found' };
    }
  }, []);

  const handleSubmit = useCallback(async () => {
    const trimmed = roomId.trim();
    if (!trimmed) {
      setError('Enter a room ID to join');
      return;
    }
    if (!OBJECT_ID_RE.test(trimmed)) {
      setError('Invalid room ID format');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const result = preview?.id === trimmed
        ? { room: preview }
        : await handleLookup(trimmed);

      if (!result || 'error' in result) {
        setError(result?.error ?? 'Party room not found');
        return;
      }

      onJoin(trimmed);
    } finally {
      setLoading(false);
    }
  }, [roomId, preview, handleLookup, onJoin]);

  const handleRoomIdChange = useCallback((value: string) => {
    setRoomId(value);
    if (error) setError('');
    if (preview && preview.id !== value.trim()) {
      setPreview(null);
    }
  }, [error, preview]);

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.keyboardWrap}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Animated.View style={[styles.backdrop, { opacity: fadeAnim }]}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />

          <Animated.View style={[styles.card, { transform: [{ scale: scaleAnim }] }]}>
            <LinearGradient colors={['#1C1238', '#0F0A24']} style={StyleSheet.absoluteFill} />

            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <X size={18} color="#FFF" />
            </TouchableOpacity>

            <View style={styles.headerRow}>
              <View style={styles.iconWrap}>
                <LogIn size={20} color="#A594FF" />
              </View>
              <View style={styles.headerText}>
                <Text style={styles.title}>Join Room</Text>
                <Text style={styles.subtitle}>Enter the room ID shared by the host</Text>
              </View>
            </View>

            <Text style={styles.label}>Room ID</Text>
            <View style={styles.inputWrap}>
              <Hash size={14} color="#A594FF" />
              <TextInput
                value={roomId}
                onChangeText={handleRoomIdChange}
                placeholder="Paste or type room ID"
                placeholderTextColor="rgba(255,255,255,0.35)"
                style={styles.input}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="off"
                testID="join-conference-room-id"
              />
            </View>

            {preview ? (
              <View style={styles.previewCard}>
                <View style={styles.previewRow}>
                  {preview.type === 'video' ? (
                    <VideoIcon size={14} color="#6EC1FF" />
                  ) : (
                    <Mic size={14} color="#FF6FA0" />
                  )}
                  <Text style={styles.previewName} numberOfLines={1}>{preview.name}</Text>
                </View>
                <Text style={styles.previewMeta}>
                  Host: {preview.host.name} · {preview.memberCount}/{preview.maxSeats} members
                </Text>
              </View>
            ) : null}

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <TouchableOpacity
              style={[styles.joinBtn, loading && styles.joinBtnDisabled]}
              onPress={() => { void handleSubmit(); }}
              disabled={loading}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={[Colors.primary, '#7B61FF']}
                style={styles.joinGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <>
                    <LogIn size={16} color="#FFF" />
                    <Text style={styles.joinText}>Join Room</Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  keyboardWrap: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 22,
    overflow: 'hidden',
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(165,148,255,0.2)',
  },
  closeBtn: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
    paddingRight: 28,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(165,148,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  title: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '800',
  },
  subtitle: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 13,
    marginTop: 2,
  },
  label: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(165,148,255,0.25)',
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 14 : 10,
    marginBottom: 12,
  },
  input: {
    flex: 1,
    color: '#FFF',
    fontSize: 14,
    fontWeight: '500',
    padding: 0,
  },
  previewCard: {
    backgroundColor: 'rgba(165,148,255,0.1)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(165,148,255,0.2)',
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  previewName: {
    flex: 1,
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700',
  },
  previewMeta: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 12,
  },
  errorText: {
    color: '#FF6B8A',
    fontSize: 12,
    marginBottom: 12,
  },
  joinBtn: {
    borderRadius: 16,
    overflow: 'hidden',
    marginTop: 4,
  },
  joinBtnDisabled: {
    opacity: 0.7,
  },
  joinGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  joinText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '800',
  },
});
