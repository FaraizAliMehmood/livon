import { isZegoNativeModuleLinked } from './zego-native';
import { isZegoInRoom } from './zego-media-control';

export const ROOM_ENTRY_PREFIX = '__livon_entry__:';

export interface RoomEntryPayload {
  v: 1;
  userId: string;
  userName: string;
  entryEffectUrl: string;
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

export function encodeRoomEntryPayload(payload: RoomEntryPayload): string {
  return `${ROOM_ENTRY_PREFIX}${JSON.stringify(payload)}`;
}

export function parseRoomEntryMessage(message: string): RoomEntryPayload | null {
  if (!message.startsWith(ROOM_ENTRY_PREFIX)) return null;
  try {
    const parsed = JSON.parse(message.slice(ROOM_ENTRY_PREFIX.length)) as RoomEntryPayload;
    if (parsed?.v !== 1 || !parsed.userId || !parsed.entryEffectUrl?.trim()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function sendZegoRoomEntry(payload: RoomEntryPayload): Promise<void> {
  const ZegoUIKit = getZegoUIKit();
  if (!ZegoUIKit || !isZegoInRoom()) {
    throw new Error('Not connected to the audio room');
  }
  await ZegoUIKit.sendInRoomMessage(encodeRoomEntryPayload(payload));
}
