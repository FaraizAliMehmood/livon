import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  StatusBar, KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator,
  Image, Alert, PermissionsAndroid, findNodeHandle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CommonActions, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import {
  launchCamera, launchImageLibrary, type ImagePickerResponse,
} from 'react-native-image-picker';
import {
  ArrowLeft, Mail, Lock, Eye, EyeOff, User, UserPlus,
  AlertCircle, Gift, Camera, ImagePlus,
} from 'lucide-react-native';
import Colors from '../constants/colors';
import { getDeviceToken } from '../lib/notifications';
import { useAuth } from '../providers/AuthProvider';
import type { RootStackParamList } from '../types/navigation';

type SignUpNavigation = NativeStackNavigationProp<RootStackParamList, 'SignUp'>;

const PHOTO_PICKER_OPTIONS = {
  mediaType: 'photo' as const,
  maxWidth: 512,
  maxHeight: 512,
  quality: 0.8 as const,
  cameraType: 'front' as const,
  includeBase64: false,
};

async function requestCameraPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;

  const alreadyGranted = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA);
  if (alreadyGranted) return true;

  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.CAMERA,
    {
      title: 'Camera Permission',
      message: 'Livon needs access to your camera to take a profile photo.',
      buttonNeutral: 'Ask Me Later',
      buttonNegative: 'Cancel',
      buttonPositive: 'Allow',
    },
  );
  return result === PermissionsAndroid.RESULTS.GRANTED;
}

async function requestGalleryPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;

  if (Platform.Version >= 33) {
    const permission = PermissionsAndroid.PERMISSIONS.READ_MEDIA_IMAGES;
    const alreadyGranted = await PermissionsAndroid.check(permission);
    if (alreadyGranted) return true;

    const result = await PermissionsAndroid.request(
      permission,
      {
        title: 'Photo Library Permission',
        message: 'Livon needs access to your photos to choose a profile picture.',
        buttonNeutral: 'Ask Me Later',
        buttonNegative: 'Cancel',
        buttonPositive: 'Allow',
      },
    );
    return result === PermissionsAndroid.RESULTS.GRANTED;
  }

  const permission = PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE;
  const alreadyGranted = await PermissionsAndroid.check(permission);
  if (alreadyGranted) return true;

  const result = await PermissionsAndroid.request(
    permission,
    {
      title: 'Photo Library Permission',
      message: 'Livon needs access to your photos to choose a profile picture.',
      buttonNeutral: 'Ask Me Later',
      buttonNegative: 'Cancel',
      buttonPositive: 'Allow',
    },
  );
  return result === PermissionsAndroid.RESULTS.GRANTED;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

export default function SignUpScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<SignUpNavigation>();
  const { signupAsync } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [profilePhotoUri, setProfilePhotoUri] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPickingPhoto, setIsPickingPhoto] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const passwordFieldRef = useRef<View>(null);
  const confirmPasswordFieldRef = useRef<View>(null);
  const deviceTokenRef = useRef<string | null>(null);

  useEffect(() => {
    void getDeviceToken().then((token) => {
      deviceTokenRef.current = token;
    });
  }, []);

  const scrollToField = useCallback((fieldRef: React.RefObject<View | null>) => {
    setTimeout(() => {
      const field = fieldRef.current;
      const scrollHandle = scrollRef.current ? findNodeHandle(scrollRef.current) : null;
      if (!field || scrollHandle == null) return;

      field.measureLayout(
        scrollHandle,
        (_x, y) => {
          scrollRef.current?.scrollTo({ y: Math.max(0, y - 32), animated: true });
        },
        () => {},
      );
    }, 100);
  }, []);

  const handlePhotoResult = useCallback((response: ImagePickerResponse) => {
    if (response.didCancel) return;
    if (response.errorCode) {
      Alert.alert(
        'Photo Error',
        response.errorMessage ?? 'Could not select a photo. Please try again.',
      );
      return;
    }
    const uri = response.assets?.[0]?.uri;
    if (uri) {
      setProfilePhotoUri(uri);
      setLocalError(null);
    }
  }, []);

  const openCamera = useCallback(async () => {
    setIsPickingPhoto(true);
    try {
      const granted = await requestCameraPermission();
      if (!granted) {
        Alert.alert(
          'Permission Required',
          'Camera access is needed to take a profile photo. Please enable it in Settings.',
        );
        return;
      }
      const result = await launchCamera(PHOTO_PICKER_OPTIONS);
      handlePhotoResult(result);
    } finally {
      setIsPickingPhoto(false);
    }
  }, [handlePhotoResult]);

  const openGallery = useCallback(async () => {
    setIsPickingPhoto(true);
    try {
      const granted = await requestGalleryPermission();
      if (!granted) {
        Alert.alert(
          'Permission Required',
          'Photo library access is needed to choose a profile picture. Please enable it in Settings.',
        );
        return;
      }
      const result = await launchImageLibrary(PHOTO_PICKER_OPTIONS);
      handlePhotoResult(result);
    } finally {
      setIsPickingPhoto(false);
    }
  }, [handlePhotoResult]);

  const handlePickProfilePhoto = useCallback(() => {
    Alert.alert(
      'Profile Photo',
      'Choose how you want to add your profile picture.',
      [
        { text: 'Take Photo', onPress: () => { void openCamera(); } },
        { text: 'Choose from Gallery', onPress: () => { void openGallery(); } },
        { text: 'Cancel', style: 'cancel' },
      ],
    );
  }, [openCamera, openGallery]);

  const goToMainTabs = useCallback(() => {
    navigation.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [{ name: 'MainTabs' }],
      }),
    );
  }, [navigation]);

  const handleSignUp = useCallback(async () => {
    setLocalError(null);
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName || trimmedName.length < 2) {
      setLocalError('Please enter a display name (at least 2 characters).');
      return;
    }
    if (!trimmedEmail || !EMAIL_RE.test(trimmedEmail)) {
      setLocalError('Please enter a valid email address.');
      return;
    }
    if (password.length < MIN_PASSWORD) {
      setLocalError(`Password must be at least ${MIN_PASSWORD} characters.`);
      return;
    }
    if (password !== confirmPassword) {
      setLocalError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      await signupAsync({
        name: trimmedName,
        email: trimmedEmail,
        password,
        gender,
        avatarUri: profilePhotoUri,
        ...(deviceTokenRef.current ? { deviceToken: deviceTokenRef.current } : {}),
      });
      goToMainTabs();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Sign up failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }, [name, email, password, confirmPassword, gender, profilePhotoUri, signupAsync, goToMainTabs]);

  const errorMessage = localError;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient
        colors={['#1B1040', '#141428', '#0B0B1A']}
        style={StyleSheet.absoluteFill}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top : 0}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[
            styles.scroll,
            { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 120 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          automaticallyAdjustKeyboardInsets
        >
          <View style={styles.headerRow}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => navigation.goBack()}
            >
              <ArrowLeft size={22} color="#FFF" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Create Account</Text>
            <View style={styles.backBtnPlaceholder} />
          </View>

          <LinearGradient
            colors={['rgba(255,45,85,0.15)', 'rgba(123,97,255,0.1)']}
            style={styles.bonusBanner}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <Gift size={18} color={Colors.gold} />
            <Text style={styles.bonusText}>Get 100 free coins when you join!</Text>
          </LinearGradient>

          <View style={styles.card}>
            <Text style={styles.label}>Profile Photo</Text>
            <TouchableOpacity
              style={styles.avatarPicker}
              onPress={handlePickProfilePhoto}
              disabled={isPickingPhoto}
              activeOpacity={0.85}
              testID="signup-profile-photo"
            >
              <View style={styles.avatarRing}>
                {profilePhotoUri ? (
                  <Image source={{ uri: profilePhotoUri }} style={styles.avatarImage} />
                ) : (
                  <LinearGradient
                    colors={['rgba(255,45,85,0.25)', 'rgba(123,97,255,0.2)']}
                    style={styles.avatarPlaceholder}
                  >
                    <User size={36} color={Colors.textMuted} />
                  </LinearGradient>
                )}
              </View>
              <View style={styles.avatarPickerTextWrap}>
                <Text style={styles.avatarPickerTitle}>
                  {profilePhotoUri ? 'Change photo' : 'Add profile photo'}
                </Text>
                <View style={styles.avatarPickerActions}>
                  <View style={styles.avatarPickerChip}>
                    <Camera size={12} color={Colors.secondary} />
                    <Text style={styles.avatarPickerChipText}>Camera</Text>
                  </View>
                  <View style={styles.avatarPickerChip}>
                    <ImagePlus size={12} color={Colors.secondary} />
                    <Text style={styles.avatarPickerChipText}>Gallery</Text>
                  </View>
                </View>
              </View>
            </TouchableOpacity>

            <Text style={styles.label}>Display Name</Text>
            <View style={[styles.inputWrap, errorMessage && styles.inputError]}>
              <User size={18} color={Colors.textMuted} />
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={(t) => { setName(t); setLocalError(null); }}
                placeholder="Your name"
                placeholderTextColor={Colors.textMuted}
                autoCapitalize="words"
                autoComplete="name"
                testID="signup-name"
              />
            </View>

            <Text style={styles.label}>Email</Text>
            <View style={[styles.inputWrap, errorMessage && styles.inputError]}>
              <Mail size={18} color={Colors.textMuted} />
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={(t) => { setEmail(t); setLocalError(null); }}
                placeholder="you@example.com"
                placeholderTextColor={Colors.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                testID="signup-email"
              />
            </View>

            <Text style={styles.label}>Password</Text>
            <View
              ref={passwordFieldRef}
              style={[styles.inputWrap, errorMessage && styles.inputError]}
            >
              <Lock size={18} color={Colors.textMuted} />
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={(t) => { setPassword(t); setLocalError(null); }}
                placeholder="At least 8 characters"
                placeholderTextColor={Colors.textMuted}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoComplete="new-password"
                onFocus={() => scrollToField(passwordFieldRef)}
                testID="signup-password"
              />
              <TouchableOpacity
                onPress={() => setShowPassword(v => !v)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                {showPassword
                  ? <EyeOff size={18} color={Colors.textMuted} />
                  : <Eye size={18} color={Colors.textMuted} />}
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Confirm Password</Text>
            <View
              ref={confirmPasswordFieldRef}
              style={[styles.inputWrap, errorMessage && styles.inputError]}
            >
              <Lock size={18} color={Colors.textMuted} />
              <TextInput
                style={styles.input}
                value={confirmPassword}
                onChangeText={(t) => { setConfirmPassword(t); setLocalError(null); }}
                placeholder="Re-enter password"
                placeholderTextColor={Colors.textMuted}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoComplete="new-password"
                onFocus={() => scrollToField(confirmPasswordFieldRef)}
                onSubmitEditing={handleSignUp}
                testID="signup-confirm-password"
              />
              <TouchableOpacity
                onPress={() => setShowPassword(v => !v)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                {showPassword
                  ? <EyeOff size={18} color={Colors.textMuted} />
                  : <Eye size={18} color={Colors.textMuted} />}
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Gender</Text>
            <View style={styles.genderRow}>
              <TouchableOpacity
                style={[styles.genderBtn, gender === 'male' && styles.genderBtnActive]}
                onPress={() => setGender('male')}
                activeOpacity={0.8}
              >
                <Text style={[styles.genderText, gender === 'male' && styles.genderTextActive]}>
                  ♂ Male
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.genderBtn, gender === 'female' && styles.genderBtnActiveFemale]}
                onPress={() => setGender('female')}
                activeOpacity={0.8}
              >
                <Text style={[styles.genderText, gender === 'female' && styles.genderTextActive]}>
                  ♀ Female
                </Text>
              </TouchableOpacity>
            </View>

            {errorMessage ? (
              <View style={styles.errorRow}>
                <AlertCircle size={14} color={Colors.danger} />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={[styles.primaryBtn, isSubmitting && styles.btnDisabled]}
              onPress={() => { void handleSignUp(); }}
              disabled={isSubmitting}
              activeOpacity={0.85}
              testID="signup-submit"
            >
              <LinearGradient
                colors={[...Colors.gradient.purple]}
                style={styles.primaryGrad}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                {isSubmitting
                  ? <ActivityIndicator color="#FFF" size="small" />
                  : <>
                      <UserPlus size={18} color="#FFF" />
                      <Text style={styles.primaryText}>Create Account</Text>
                    </>}
              </LinearGradient>
            </TouchableOpacity>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Already have an account?</Text>
            <TouchableOpacity onPress={() => navigation.goBack()}>
              <Text style={styles.footerLink}>Sign In</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.dark },
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 24,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnPlaceholder: { width: 40 },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  bonusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.2)',
  },
  bonusText: {
    fontSize: 13,
    fontWeight: '600' as const,
    color: Colors.gold,
  },
  card: {
    backgroundColor: Colors.darkCard,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  avatarPicker: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: Colors.darkSurface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
    marginBottom: 16,
  },
  avatarRing: {
    width: 72,
    height: 72,
    borderRadius: 36,
    position: 'relative',
  },
  avatarImage: {
    width: 72,
    height: 72,
    borderRadius: 36,
  },
  avatarPlaceholder: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  avatarPickerTextWrap: {
    flex: 1,
    gap: 8,
  },
  avatarPickerTitle: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  avatarPickerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  avatarPickerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(123,97,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(123,97,255,0.25)',
  },
  avatarPickerChipText: {
    fontSize: 11,
    fontWeight: '600' as const,
    color: Colors.secondary,
  },
  label: {
    fontSize: 12,
    fontWeight: '600' as const,
    color: Colors.textSecondary,
    marginBottom: 8,
    marginTop: 4,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.darkSurface,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 14 : 10,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
    marginBottom: 12,
  },
  inputError: {
    borderColor: Colors.danger,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: Colors.text,
    padding: 0,
  },
  genderRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 8,
  },
  genderBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: Colors.darkSurface,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  genderBtnActive: {
    backgroundColor: 'rgba(10,132,255,0.15)',
    borderColor: Colors.info,
  },
  genderBtnActiveFemale: {
    backgroundColor: 'rgba(255,45,85,0.15)',
    borderColor: Colors.primary,
  },
  genderText: {
    fontSize: 14,
    fontWeight: '600' as const,
    color: Colors.textMuted,
  },
  genderTextActive: {
    color: Colors.text,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
    marginTop: 4,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    color: Colors.danger,
    fontWeight: '600' as const,
  },
  primaryBtn: {
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 8,
  },
  btnDisabled: { opacity: 0.7 },
  primaryGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
  },
  primaryText: {
    fontSize: 16,
    fontWeight: '800' as const,
    color: '#FFF',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 28,
  },
  footerText: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: Colors.secondary,
  },
});
