import { isZegoNativeModuleLinked } from './zego-native';
import { isZegoInRoom } from './zego-media-control';

export const ROOM_GIFT_PREFIX = '__livon_gift__:';

export interface RoomGiftPayload {
  v: 1;
  giftId: string;
  name: string;
  icon: string;
  count: number;
  price: number;
  category: string;
  pngUrl?: string;
  svgaUrl?: string;
  animationFileName?: string;
  soundUrl?: string;
  recipientIds: string[];
  giftLabel: string;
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

export function encodeRoomGiftPayload(payload: RoomGiftPayload): string {
  return `${ROOM_GIFT_PREFIX}${JSON.stringify(payload)}`;
}

export function parseRoomGiftMessage(message: string): RoomGiftPayload | null {
  if (!message.startsWith(ROOM_GIFT_PREFIX)) return null;
  try {
    const parsed = JSON.parse(message.slice(ROOM_GIFT_PREFIX.length)) as RoomGiftPayload;
    if (parsed?.v !== 1 || !parsed.name) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function sendZegoRoomGift(payload: RoomGiftPayload): Promise<void> {
  const ZegoUIKit = getZegoUIKit();
  if (!ZegoUIKit || !isZegoInRoom()) {
    throw new Error('Not connected to the audio room');
  }
  await ZegoUIKit.sendInRoomMessage(encodeRoomGiftPayload(payload));
}
