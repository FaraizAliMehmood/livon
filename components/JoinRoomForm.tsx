import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  Animated,
  Dimensions,
  ScrollView,
  Platform,Image
} from 'react-native';

import { LinearGradient } from 'react-native-linear-gradient';
import {
  X,
  Sparkles,
  Mic,
  MicOff,
  Check,
  ShieldCheck,
  PartyPopper,
} from 'lucide-react-native';
import Colors from '@/constants/colors';
import { ensureMicrophonePermission } from '@/utils/zego-permissions';

const { width } = Dimensions.get('window');

export interface JoinRegistrationData {
  nickname: string;
  gender: 'male' | 'female';
  preferredSeat: number | 'auto';
  micEnabled: boolean;
  agreeRules: boolean;
}

interface JoinRoomFormProps {
  visible: boolean;
  roomName: string;
  hostName: string;
  hostAvatar: string;
  totalSeats: number;
  occupiedSeats: number[];
  defaultNickname: string;
  defaultGender: 'male' | 'female';
  onJoin: (data: JoinRegistrationData) => void;
  onClose: () => void;
}

export default function JoinRoomForm({
  visible,
  roomName,
  hostName,
  hostAvatar,
  totalSeats,
  occupiedSeats,
  defaultNickname,
  defaultGender,
  onJoin,
  onClose,
}: JoinRoomFormProps) {
  const [nickname, setNickname] = useState<string>(defaultNickname);
  const [gender, setGender] = useState<'male' | 'female'>(defaultGender);
  const [preferredSeat, setPreferredSeat] = useState<number | 'auto'>('auto');
  const [micEnabled, setMicEnabled] = useState<boolean>(false);
  const [agreeRules, setAgreeRules] = useState<boolean>(true);
  const [error, setError] = useState<string>('');

  const fadeAnim = useRef<Animated.Value>(new Animated.Value(0)).current;
  const scaleAnim = useRef<Animated.Value>(new Animated.Value(0.9)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 260,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 7,
          tension: 90,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      fadeAnim.setValue(0);
      scaleAnim.setValue(0.9);
    }
  }, [visible, fadeAnim, scaleAnim]);

  const handleSubmit = useCallback(() => {
    const trimmed = nickname.trim();
    if (trimmed.length < 2) {
      setError('Nickname must be at least 2 characters');
      return;
    }
    if (trimmed.length > 18) {
      setError('Nickname must be 18 characters or fewer');
      return;
    }
    if (!agreeRules) {
      setError('Please agree to the room rules');
      return;
    }
    setError('');
    console.log('[JoinRoomForm] Submitting registration:', {
      nickname: trimmed,
      gender,
      preferredSeat,
      micEnabled,
    });
    onJoin({
      nickname: trimmed,
      gender,
      preferredSeat,
      micEnabled,
      agreeRules,
    });
  }, [nickname, gender, preferredSeat, micEnabled, agreeRules, onJoin]);

  const seatOptions: Array<{ key: string; value: number | 'auto'; label: string; available: boolean }> = [
    { key: 'auto', value: 'auto', label: 'Auto', available: true },
    ...Array.from({ length: Math.max(0, totalSeats - 1) }, (_, i) => {
      const idx = i + 1;
      return {
        key: `seat_${idx}`,
        value: idx,
        label: `Seat ${idx + 1}`,
        available: !occupiedSeats.includes(idx),
      };
    }),
  ];

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Animated.View style={[styles.backdrop, { opacity: fadeAnim }]}>
        <Animated.View style={[styles.card, { transform: [{ scale: scaleAnim }] }]}>
          <LinearGradient
            colors={["#1C1238", "#0F0A24"]}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.glow} pointerEvents="none">
            <LinearGradient
              colors={["rgba(255,45,149,0.35)", "transparent"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          </View>

          <TouchableOpacity style={styles.closeBtn} onPress={onClose} testID="join-form-close">
            <X size={18} color="#FFF" />
          </TouchableOpacity>

          <View style={styles.headerRow}>
            <View style={styles.hostAvatarWrap}>
              <Image source={{ uri: hostAvatar }} style={styles.hostAvatar} />
              <View style={styles.liveDot} />
            </View>
            <View style={styles.headerText}>
              <View style={styles.titleRow}>
                <PartyPopper size={14} color="#FFD166" />
                <Text style={styles.title}>Join the Party</Text>
              </View>
              <Text style={styles.subtitle} numberOfLines={1}>
                {roomName}
              </Text>
              <Text style={styles.hostLine} numberOfLines={1}>
                Hosted by {hostName}
              </Text>
            </View>
          </View>

          <ScrollView
            style={styles.body}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.label}>Display nickname</Text>
            <View style={styles.inputWrap}>
              <Sparkles size={14} color="#FF6FA0" />
              <TextInput
                value={nickname}
                onChangeText={(t) => {
                  setNickname(t);
                  if (error) setError('');
                }}
                placeholder="Enter your nickname"
                placeholderTextColor="rgba(255,255,255,0.35)"
                style={styles.input}
                maxLength={18}
                autoCorrect={false}
                testID="join-form-nickname"
              />
              <Text style={styles.counter}>{nickname.length}/18</Text>
            </View>

            <Text style={styles.label}>Gender</Text>
            <View style={styles.row}>
              <TouchableOpacity
                style={[styles.chip, gender === 'female' && styles.chipActiveFemale]}
                onPress={() => setGender('female')}
                activeOpacity={0.8}
              >
                <Text style={[styles.chipText, gender === 'female' && styles.chipTextActive]}>
                  ♀ Female
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.chip, gender === 'male' && styles.chipActiveMale]}
                onPress={() => setGender('male')}
                activeOpacity={0.8}
              >
                <Text style={[styles.chipText, gender === 'male' && styles.chipTextActive]}>
                  ♂ Male
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Pick a seat</Text>
            <View style={styles.seatRow}>
              {seatOptions.map((opt) => {
                const isActive = preferredSeat === opt.value;
                const disabled = !opt.available;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[
                      styles.seatChip,
                      isActive && styles.seatChipActive,
                      disabled && styles.seatChipDisabled,
                    ]}
                    onPress={() => !disabled && setPreferredSeat(opt.value)}
                    activeOpacity={disabled ? 1 : 0.8}
                  >
                    <Text
                      style={[
                        styles.seatChipText,
                        isActive && styles.seatChipTextActive,
                        disabled && styles.seatChipTextDisabled,
                      ]}
                    >
                      {opt.label}
                    </Text>
                    {disabled && <Text style={styles.seatTaken}>taken</Text>}
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>Microphone</Text>
            <TouchableOpacity
              style={[styles.micToggle, micEnabled && styles.micToggleActive]}
              onPress={() => {
                void (async () => {
                  if (micEnabled) {
                    setMicEnabled(false);
                    return;
                  }
                  const result = await ensureMicrophonePermission();
                  if (result.granted) {
                    setMicEnabled(true);
                  }
                })();
              }}
              activeOpacity={0.8}
            >
              {micEnabled ? (
                <Mic size={16} color="#FFF" />
              ) : (
                <MicOff size={16} color="#FFB1C8" />
              )}
              <Text style={[styles.micText, micEnabled && styles.micTextActive]}>
                {micEnabled ? 'Mic on — ready to talk' : 'Mic off — listen only'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.rulesRow}
              onPress={() => setAgreeRules((v) => !v)}
              activeOpacity={0.8}
            >
              <View style={[styles.checkbox, agreeRules && styles.checkboxActive]}>
                {agreeRules && <Check size={12} color="#FFF" />}
              </View>
              <View style={styles.rulesTextWrap}>
                <View style={styles.rulesTitleRow}>
                  <ShieldCheck size={12} color="#5AC8FA" />
                  <Text style={styles.rulesTitle}>I agree to the room rules</Text>
                </View>
                <Text style={styles.rulesBody}>
                  Be respectful. No spam, harassment, or NSFW content. The host can mute or
                  remove anyone breaking the rules.
                </Text>
              </View>
            </TouchableOpacity>

            {error.length > 0 && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}
          </ScrollView>

          <TouchableOpacity activeOpacity={0.85} onPress={handleSubmit} testID="join-form-submit">
            <LinearGradient
              colors={["#FF2D95", "#A12CFF"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.joinBtn}
            >
              <PartyPopper size={16} color="#FFF" />
              <Text style={styles.joinBtnText}>Enter the Party</Text>
            </LinearGradient>
          </TouchableOpacity>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5,2,18,0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: Math.min(width - 32, 380),
    borderRadius: 24,
    overflow: 'hidden',
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    maxHeight: '92%',
  },
  glow: {
    ...StyleSheet.absoluteFill,
    opacity: 0.7,
  },
  closeBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  hostAvatarWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: '#FF2D95',
    padding: 2,
  },
  hostAvatar: {
    width: '100%',
    height: '100%',
    borderRadius: 26,
  },
  liveDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#34C759',
    borderWidth: 2,
    borderColor: '#1C1238',
  },
  headerText: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '800' as const,
  },
  subtitle: {
    color: '#FFD166',
    fontSize: 13,
    fontWeight: '700' as const,
    marginTop: 2,
  },
  hostLine: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 11,
    marginTop: 2,
  },
  body: {
    maxHeight: 380,
  },
  label: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 11,
    fontWeight: '700' as const,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.6,
    marginTop: 12,
    marginBottom: 6,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 12 : 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  input: {
    flex: 1,
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600' as const,
    padding: 0,
  },
  counter: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 11,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  chipActiveFemale: {
    backgroundColor: 'rgba(255,105,180,0.18)',
    borderColor: '#FF69B4',
  },
  chipActiveMale: {
    backgroundColor: 'rgba(90,200,250,0.18)',
    borderColor: '#5AC8FA',
  },
  chipText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 13,
    fontWeight: '700' as const,
  },
  chipTextActive: {
    color: '#FFF',
  },
  seatRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  seatChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    minWidth: 64,
  },
  seatChipActive: {
    backgroundColor: 'rgba(255,45,149,0.2)',
    borderColor: '#FF2D95',
  },
  seatChipDisabled: {
    opacity: 0.4,
  },
  seatChipText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
    fontWeight: '700' as const,
  },
  seatChipTextActive: {
    color: '#FFF',
  },
  seatChipTextDisabled: {
    color: 'rgba(255,255,255,0.3)',
  },
  seatTaken: {
    color: '#FF6B8A',
    fontSize: 9,
    marginTop: 1,
  },
  micToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  micToggleActive: {
    backgroundColor: 'rgba(52,199,89,0.18)',
    borderColor: '#34C759',
  },
  micText: {
    color: '#FFB1C8',
    fontSize: 13,
    fontWeight: '600' as const,
  },
  micTextActive: {
    color: '#FFF',
  },
  rulesRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    padding: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxActive: {
    backgroundColor: '#34C759',
    borderColor: '#34C759',
  },
  rulesTextWrap: {
    flex: 1,
  },
  rulesTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  rulesTitle: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700' as const,
  },
  rulesBody: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  errorBox: {
    marginTop: 10,
    padding: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(255,59,48,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,59,48,0.3)',
  },
  errorText: {
    color: '#FF6B6B',
    fontSize: 12,
    textAlign: 'center',
    fontWeight: '600' as const,
  },
  joinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 14,
  },
  joinBtnText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '800' as const,
    letterSpacing: 0.3,
  },
});
