import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Animated, Platform, Keyboard,
} from 'react-native';
import { Send, Smile } from 'lucide-react-native';
import { LinearGradient } from 'react-native-linear-gradient';
import Colors from '../constants/colors';

const QUICK_PHRASES = [
  '🔥 Amazing!',
  '❤️ Love it!',
  '👏 Great show!',
  '😍 So cool!',
  '🎉 Let\'s go!',
  '💎 Send gifts!',
  '🙌 Welcome!',
  '⭐ You\'re the best!',
];

interface ChatInputProps {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  variant?: 'stream' | 'audio';
  placeholder?: string;
  expanded?: boolean;
  onFocusChange?: (focused: boolean) => void;
}

function ChatInputComponent({
  value,
  onChangeText,
  onSend,
  variant = 'stream',
  placeholder,
  expanded = false,
  onFocusChange,
}: ChatInputProps) {
  const [isFocused, setIsFocused] = useState<boolean>(false);
  const [showQuickPhrases, setShowQuickPhrases] = useState<boolean>(false);
  const focusAnim = useRef(new Animated.Value(0)).current;
  const sendBtnScale = useRef(new Animated.Value(0)).current;
  const quickPhrasesAnim = useRef(new Animated.Value(0)).current;
  const phraseAnims = useRef(QUICK_PHRASES.map(() => new Animated.Value(0))).current;
  const inputRef = useRef<TextInput>(null);

  const hasText = value.trim().length > 0;

  useEffect(() => {
    Animated.spring(focusAnim, {
      toValue: isFocused ? 1 : 0,
      useNativeDriver: false,
      tension: 80,
      friction: 12,
    }).start();
  }, [isFocused, focusAnim]);

  useEffect(() => {
    Animated.spring(sendBtnScale, {
      toValue: hasText ? 1 : 0,
      useNativeDriver: true,
      tension: 120,
      friction: 8,
    }).start();
  }, [hasText, sendBtnScale]);

  useEffect(() => {
    if (showQuickPhrases) {
      Animated.timing(quickPhrasesAnim, {
        toValue: 1,
        duration: 250,
        useNativeDriver: true,
      }).start();
      phraseAnims.forEach((anim, i) => {
        anim.setValue(0);
        Animated.spring(anim, {
          toValue: 1,
          useNativeDriver: true,
          tension: 100,
          friction: 8,
          delay: i * 40,
        }).start();
      });
    } else {
      Animated.timing(quickPhrasesAnim, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }).start();
    }
  }, [showQuickPhrases, quickPhrasesAnim, phraseAnims]);

  const dismissInput = useCallback(() => {
    inputRef.current?.blur();
    Keyboard.dismiss();
    setIsFocused(false);
    setShowQuickPhrases(false);
    onFocusChange?.(false);
  }, [onFocusChange]);

  const handleQuickPhrase = useCallback((phrase: string) => {
    onChangeText(phrase);
    setShowQuickPhrases(false);
    setTimeout(() => {
      onSend();
      dismissInput();
    }, 50);
  }, [onChangeText, onSend, dismissInput]);

  const handleSend = useCallback(() => {
    if (!hasText) return;
    Animated.sequence([
      Animated.timing(sendBtnScale, { toValue: 0.7, duration: 80, useNativeDriver: true }),
      Animated.spring(sendBtnScale, { toValue: 1, useNativeDriver: true, tension: 200, friction: 6 }),
    ]).start();
    onSend();
    dismissInput();
  }, [hasText, onSend, sendBtnScale, dismissInput]);

  const handleFocus = useCallback(() => {
    setIsFocused(true);
    onFocusChange?.(true);
    console.log('[ChatInput] Input focused');
  }, [onFocusChange]);

  const handleBlur = useCallback(() => {
    setIsFocused(false);
    setShowQuickPhrases(false);
    onFocusChange?.(false);
    console.log('[ChatInput] Input blurred');
  }, [onFocusChange]);

  const toggleQuickPhrases = useCallback(() => {
    if (!showQuickPhrases) {
      inputRef.current?.focus();
    }
    setShowQuickPhrases(prev => !prev);
  }, [showQuickPhrases]);

  const isStream = variant === 'stream';

  const borderColor = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [
      isStream ? 'rgba(255,255,255,0.08)' : 'rgba(90, 200, 250, 0.75)',
      isStream ? 'rgba(255,45,85,0.5)' : Colors.info,
    ],
  });

  const bgColor = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [
      isStream ? 'rgba(255,255,255,0.1)' : Colors.darkCard,
      isStream ? 'rgba(255,255,255,0.16)' : 'rgba(20,20,40,0.95)',
    ],
  });

  return (
    <View style={styles.wrapper}>
      {showQuickPhrases && (
        <Animated.View
          style={[
            styles.quickPhrasesContainer,
            {
              opacity: quickPhrasesAnim,
              transform: [{
                translateY: quickPhrasesAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [20, 0],
                }),
              }],
            },
          ]}
        >
          <View style={styles.quickPhrasesRow}>
            {QUICK_PHRASES.map((phrase, idx) => (
              <Animated.View
                key={phrase}
                style={{
                  opacity: phraseAnims[idx],
                  transform: [{
                    scale: phraseAnims[idx].interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.6, 1],
                    }),
                  }],
                }}
              >
                <TouchableOpacity
                  style={styles.quickPhraseChip}
                  onPress={() => handleQuickPhrase(phrase)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.quickPhraseText}>{phrase}</Text>
                </TouchableOpacity>
              </Animated.View>
            ))}
          </View>
        </Animated.View>
      )}

      <View style={[styles.inputRow, expanded && styles.inputRowExpanded]}>
        {!expanded && isStream && (
          <TouchableOpacity
            style={[styles.quickBtn, showQuickPhrases && styles.quickBtnActive]}
            onPress={toggleQuickPhrases}
            activeOpacity={0.7}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <Smile size={20} color={showQuickPhrases ? '#FFD700' : 'rgba(255,255,255,0.5)'} />
          </TouchableOpacity>
        )}

        <Animated.View
          style={[
            styles.inputContainer,
            !isStream && styles.inputContainerAudio,
            expanded && (isStream ? styles.inputContainerExpanded : styles.inputContainerAudioExpanded),
            {
              backgroundColor: bgColor,
              borderColor,
            },
          ]}
        >
          <TextInput
            ref={inputRef}
            style={[styles.textInput, !isStream && styles.textInputAudio]}
            placeholder={placeholder ?? 'Say something...'}
            placeholderTextColor={isStream ? 'rgba(255,255,255,0.35)' : Colors.textMuted}
            value={value}
            onChangeText={onChangeText}
            onSubmitEditing={handleSend}
            returnKeyType="send"
            onFocus={handleFocus}
            onBlur={handleBlur}
            testID="chat-input"
            maxLength={200}
          />

          {hasText && (
            <View style={styles.charCounter}>
              <Text style={styles.charCountText}>{value.length}/200</Text>
            </View>
          )}

          <Animated.View
            style={[
              styles.sendBtnWrap,
              {
                transform: [{ scale: sendBtnScale }],
                opacity: sendBtnScale,
              },
            ]}
          >
            <TouchableOpacity
              onPress={handleSend}
              activeOpacity={0.8}
              style={styles.sendBtnOuter}
            >
              <LinearGradient
                colors={isStream ? ['#FF2D55', '#FF6B8A'] : ['#0A84FF', '#5AC8FA']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.sendBtnGrad}
              >
                <Send size={14} color="#FFF" style={{ marginLeft: 1 }} />
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>
        </Animated.View>
      </View>
    </View>
  );
}

export default React.memo(ChatInputComponent);

const styles = StyleSheet.create({
  wrapper: {
    gap: 6,
  },
  quickPhrasesContainer: {
    marginBottom: 4,
  },
  quickPhrasesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  quickPhraseChip: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 0.5,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  quickPhraseText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '500' as const,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inputRowExpanded: {
    width: '100%',
    gap: 0,
  },
  quickBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickBtnActive: {
    backgroundColor: 'rgba(255,215,0,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.3)',
  },
  inputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 24,
    paddingHorizontal: 16,
    borderWidth: 1,
    minHeight: 44,
  },
  inputContainerAudio: {
    borderRadius: 22,
    borderWidth: 1.5,
    backgroundColor: Colors.darkCard,
  },
  inputContainerExpanded: {
    borderRadius: 0,
    borderWidth: 0,
    minHeight: 48,
    paddingHorizontal: 12,
  },
  inputContainerAudioExpanded: {
    borderRadius: 22,
    borderWidth: 1.5,
    minHeight: 44,
    paddingHorizontal: 14,
  },
  textInput: {
    flex: 1,
    color: '#FFF',
    fontSize: 14,
    paddingVertical: Platform.OS === 'web' ? 10 : 10,
    lineHeight: 18,
  },
  textInputAudio: {
    color: Colors.text,
  },
  charCounter: {
    marginRight: 8,
  },
  charCountText: {
    color: 'rgba(255,255,255,0.25)',
    fontSize: 10,
    fontWeight: '500' as const,
  },
  sendBtnWrap: {
    marginLeft: 2,
  },
  sendBtnOuter: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  sendBtnGrad: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
