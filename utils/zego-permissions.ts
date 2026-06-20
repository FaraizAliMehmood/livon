import { Linking, PermissionsAndroid, Platform } from 'react-native';
import { VisionCamera } from 'react-native-vision-camera';

export type MicrophonePermissionResult = {
  granted: boolean;
  /** User permanently denied — must open Settings. */
  blocked: boolean;
};

export function getMicrophonePermissionStatus(): 'authorized' | 'not-determined' | 'denied' | 'restricted' {
  try {
    return VisionCamera.microphonePermissionStatus;
  } catch {
    return Platform.OS === 'android' ? 'not-determined' : 'not-determined';
  }
}

export async function requestMicrophonePermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    const alreadyGranted = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
    if (alreadyGranted) {
      return true;
    }
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO, {
      title: 'Microphone access',
      message: 'Livon needs your microphone so you can speak in audio rooms.',
      buttonPositive: 'Allow',
      buttonNegative: 'Deny',
    });
    return result === PermissionsAndroid.RESULTS.GRANTED;
  }

  try {
    return await VisionCamera.requestMicrophonePermission();
  } catch {
    return false;
  }
}

export async function ensureMicrophonePermission(): Promise<MicrophonePermissionResult> {
  const status = getMicrophonePermissionStatus();
  if (status === 'authorized') {
    return { granted: true, blocked: false };
  }

  if (status === 'denied' || status === 'restricted') {
    return { granted: false, blocked: true };
  }

  const granted = await requestMicrophonePermission();
  if (granted) {
    return { granted: true, blocked: false };
  }

  const afterStatus = getMicrophonePermissionStatus();
  return {
    granted: false,
    blocked: afterStatus === 'denied' || afterStatus === 'restricted',
  };
}

export function openAppSettings(): void {
  void Linking.openSettings();
}

/** Requests mic (required) and camera (optional) for Zego live sessions. */
export async function ensureZegoMediaPermissions(options?: { requireCamera?: boolean }): Promise<boolean> {
  const mic = await ensureMicrophonePermission();
  if (!mic.granted) {
    return false;
  }

  if (!options?.requireCamera) {
    return true;
  }

  if (Platform.OS !== 'android') {
    try {
      if (VisionCamera.cameraPermissionStatus === 'authorized') {
        return true;
      }
      return VisionCamera.requestCameraPermission();
    } catch {
      return true;
    }
  }

  const cameraGranted = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA);
  if (cameraGranted) {
    return true;
  }

  const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA, {
    title: 'Camera access',
    message: 'Livon needs camera access for live video.',
    buttonPositive: 'Allow',
    buttonNegative: 'Deny',
  });
  return result === PermissionsAndroid.RESULTS.GRANTED;
}
