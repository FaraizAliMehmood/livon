import { isZegoNativeModuleLinked } from './zego-native';
import { isZegoInRoom } from './zego-media-control';

export const ROOM_KICK_PREFIX = '__livon_kick__:';

export interface RoomKickPayload {
  v: 1;
  userId: string;
  userName?: string;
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

export function encodeRoomKickPayload(payload: RoomKickPayload): string {
  return `${ROOM_KICK_PREFIX}${JSON.stringify(payload)}`;
}

export function parseRoomKickMessage(message: string): RoomKickPayload | null {
  if (!message.startsWith(ROOM_KICK_PREFIX)) return null;
  try {
    const parsed = JSON.parse(message.slice(ROOM_KICK_PREFIX.length)) as RoomKickPayload;
    if (parsed?.v !== 1 || !parsed.userId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function sendZegoRoomKick(payload: RoomKickPayload): Promise<void> {
  const ZegoUIKit = getZegoUIKit();
  if (!ZegoUIKit || !isZegoInRoom()) {
    throw new Error('Not connected to the audio room');
  }
  await ZegoUIKit.sendInRoomMessage(encodeRoomKickPayload(payload));
}
