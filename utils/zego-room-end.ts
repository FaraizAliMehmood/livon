import { isZegoNativeModuleLinked } from './zego-native';
import { isZegoInRoom } from './zego-media-control';

export const ROOM_END_PREFIX = '__livon_room_end__:';

export interface RoomEndPayload {
  v: 1;
  roomId: string;
  hostName?: string;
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

export function encodeRoomEndPayload(payload: RoomEndPayload): string {
  return `${ROOM_END_PREFIX}${JSON.stringify(payload)}`;
}

export function parseRoomEndMessage(message: string): RoomEndPayload | null {
  if (!message.startsWith(ROOM_END_PREFIX)) return null;
  try {
    const parsed = JSON.parse(message.slice(ROOM_END_PREFIX.length)) as RoomEndPayload;
    if (parsed?.v !== 1 || !parsed.roomId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function sendZegoRoomEnd(payload: RoomEndPayload): Promise<void> {
  const ZegoUIKit = getZegoUIKit();
  if (!ZegoUIKit || !isZegoInRoom()) {
    throw new Error('Not connected to the audio room');
  }
  await ZegoUIKit.sendInRoomMessage(encodeRoomEndPayload(payload));
}
