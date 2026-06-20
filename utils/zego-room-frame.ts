import { isZegoNativeModuleLinked } from './zego-native';
import { isZegoInRoom } from './zego-media-control';

export const ROOM_FRAME_PREFIX = '__livon_frame__:';

export interface RoomFramePayload {
  v: 1;
  userId: string;
  frameUrl: string;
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

export function encodeRoomFramePayload(payload: RoomFramePayload): string {
  return `${ROOM_FRAME_PREFIX}${JSON.stringify(payload)}`;
}

export function parseRoomFrameMessage(message: string): RoomFramePayload | null {
  if (!message.startsWith(ROOM_FRAME_PREFIX)) return null;
  try {
    const parsed = JSON.parse(message.slice(ROOM_FRAME_PREFIX.length)) as RoomFramePayload;
    if (parsed?.v !== 1 || !parsed.userId || !parsed.frameUrl?.trim()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function sendZegoRoomFrame(payload: RoomFramePayload): Promise<void> {
  const ZegoUIKit = getZegoUIKit();
  if (!ZegoUIKit || !isZegoInRoom()) {
    throw new Error('Not connected to the audio room');
  }
  await ZegoUIKit.sendInRoomMessage(encodeRoomFramePayload(payload));
}
