import { isZegoNativeModuleLinked } from './zego-native';
import { isZegoInRoom } from './zego-media-control';

export const ROOM_THEME_PREFIX = '__livon_theme__:';

export interface RoomThemePayload {
  v: 1;
  userId: string;
  themeUrl: string;
}

function getZegoUIKit() {
  if (!isZegoNativeModuleLinked()) return null;
  try {
    return require('@zegocloud/zego-uikit-rn').default as {
      sendInRoomMessage: (message: string) => Promise<{ messageID?: string }>;
    };
  } catch {
    return null;
  }
}

export function encodeRoomThemePayload(payload: RoomThemePayload): string {
  return `${ROOM_THEME_PREFIX}${JSON.stringify(payload)}`;
}

export function parseRoomThemeMessage(message: string): RoomThemePayload | null {
  if (!message.startsWith(ROOM_THEME_PREFIX)) return null;
  try {
    const parsed = JSON.parse(message.slice(ROOM_THEME_PREFIX.length)) as RoomThemePayload;
    if (parsed?.v !== 1 || !parsed.userId || !parsed.themeUrl?.trim()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function sendZegoRoomTheme(payload: RoomThemePayload): Promise<void> {
  const ZegoUIKit = getZegoUIKit();
  if (!ZegoUIKit || !isZegoInRoom()) {
    throw new Error('Not connected to the audio room');
  }
  await ZegoUIKit.sendInRoomMessage(encodeRoomThemePayload(payload));
}
