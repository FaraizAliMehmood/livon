import { isZegoNativeModuleLinked } from './zego-native';
import { sanitizeZegoId } from './zego-ids';

type ZegoUIKitType = {
  inRoom: () => boolean;
  turnMicrophoneOn: (userID: string, on: boolean) => Promise<void>;
  turnCameraOn: (userID: string, on: boolean) => Promise<void>;
  onJoinRoom: (callbackID: string, callback?: () => void) => void;
};

let pendingMic: { userId: string; enabled: boolean } | null = null;
let joinListenerRegistered = false;

function getZegoUIKit(): ZegoUIKitType | null {
  if (!isZegoNativeModuleLinked()) return null;
  try {
    return require('@zegocloud/zego-uikit-rn').default as ZegoUIKitType;
  } catch {
    return null;
  }
}

function runZegoTask(promise: Promise<unknown>, label: string): void {
  void promise.catch((error) => {
    console.log(`[ZegoMedia] ${label} failed:`, error);
  });
}

function flushPendingMic(): void {
  const ZegoUIKit = getZegoUIKit();
  if (!ZegoUIKit?.inRoom() || !pendingMic) return;

  const { userId, enabled } = pendingMic;
  pendingMic = null;
  runZegoTask(ZegoUIKit.turnMicrophoneOn(userId, enabled), 'setMic');
}

function ensureJoinListener(): void {
  if (joinListenerRegistered) return;
  const ZegoUIKit = getZegoUIKit();
  if (!ZegoUIKit) return;

  joinListenerRegistered = true;
  ZegoUIKit.onJoinRoom('zego-media-control', () => {
    flushPendingMic();
  });
}

export function isZegoInRoom(): boolean {
  return getZegoUIKit()?.inRoom() ?? false;
}

export function setZegoMicEnabled(userId: string, enabled: boolean): void {
  const ZegoUIKit = getZegoUIKit();
  if (!ZegoUIKit) return;

  const zegoUserId = sanitizeZegoId(userId, 'user');

  if (!ZegoUIKit.inRoom()) {
    pendingMic = { userId: zegoUserId, enabled };
    ensureJoinListener();
    return;
  }

  pendingMic = null;
  runZegoTask(ZegoUIKit.turnMicrophoneOn(zegoUserId, enabled), 'setMic');
}

export function setZegoCameraEnabled(userId: string, enabled: boolean): void {
  const ZegoUIKit = getZegoUIKit();
  if (!ZegoUIKit) return;

  if (!ZegoUIKit.inRoom()) {
    console.log('[ZegoMedia] Skipping setCamera — not in room yet');
    return;
  }

  runZegoTask(
    ZegoUIKit.turnCameraOn(sanitizeZegoId(userId, 'user'), enabled),
    'setCamera',
  );
}

export function buildZegoWebViewControlScript(command: 'mic' | 'camera', enabled: boolean): string {
  return `(function(){try{if(window.__zegoCmd){window.__zegoCmd(${JSON.stringify({ cmd: command, on: enabled })});}}catch(e){}})();true;`;
}
