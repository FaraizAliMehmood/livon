import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  Animated,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { LinearGradient } from 'react-native-linear-gradient';
import { X, Plus, Mic } from 'lucide-react-native';
import Colors from '@/constants/colors';

interface CreateRoomModalProps {
  visible: boolean;
  onClose: () => void;
  onCreate: (name: string) => void;
}

export default function CreateRoomModal({
  visible,
  onClose,
  onCreate,
}: CreateRoomModalProps) {
  const [roomName, setRoomName] = useState('');
  const [error, setError] = useState('');

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;

  useEffect(() => {
    if (visible) {
      setRoomName('');
      setError('');
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 260, useNativeDriver: true }),
        Animated.spring(scaleAnim, { toValue: 1, friction: 7, tension: 90, useNativeDriver: true }),
      ]).start();
    } else {
      fadeAnim.setValue(0);
      scaleAnim.setValue(0.9);
    }
  }, [visible, fadeAnim, scaleAnim]);

  const handleSubmit = useCallback(() => {
    const trimmed = roomName.trim();
    if (!trimmed) {
      setError('Enter a room name');
      return;
    }
    if (trimmed.length > 50) {
      setError('Room name must be 50 characters or less');
      return;
    }
    onCreate(trimmed);
  }, [roomName, onCreate]);

  const handleRoomNameChange = useCallback((value: string) => {
    setRoomName(value);
    if (error) setError('');
  }, [error]);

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
                <Mic size={20} color="#A594FF" />
              </View>
              <View style={styles.headerText}>
                <Text style={styles.title}>Create Room</Text>
                <Text style={styles.subtitle}>Choose a name for your audio room</Text>
              </View>
            </View>

            <Text style={styles.label}>Room Name</Text>
            <View style={styles.inputWrap}>
              <TextInput
                value={roomName}
                onChangeText={handleRoomNameChange}
                placeholder="Enter room name"
                placeholderTextColor="rgba(255,255,255,0.35)"
                style={styles.input}
                autoCapitalize="words"
                autoCorrect={false}
                autoFocus
                maxLength={50}
                returnKeyType="done"
                onSubmitEditing={handleSubmit}
                testID="create-room-name-input"
              />
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <TouchableOpacity
              style={styles.createBtn}
              onPress={handleSubmit}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={[Colors.primary, '#7B61FF']}
                style={styles.createGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                <Plus size={16} color="#FFF" />
                <Text style={styles.createText}>Create Room</Text>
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
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(165,148,255,0.25)',
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 14 : 10,
    marginBottom: 12,
  },
  input: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '500',
    padding: 0,
  },
  errorText: {
    color: '#FF6B8A',
    fontSize: 12,
    marginBottom: 12,
  },
  createBtn: {
    borderRadius: 16,
    overflow: 'hidden',
    marginTop: 4,
  },
  createGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  createText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '800',
  },
});
