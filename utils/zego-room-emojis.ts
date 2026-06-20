import { isZegoNativeModuleLinked } from './zego-native';
import { isZegoInRoom } from './zego-media-control';

export const ROOM_EMOJI_PREFIX = '__livon_emoji__:';

export interface RoomEmojiPayload {
  v: 1;
  emojiId: string;
  name: string;
  preview: string;
  format: string;
  svgaUrl?: string;
  animationFileName?: string;
  senderUserId: string;
  seatIndex: number;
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

export function encodeRoomEmojiPayload(payload: RoomEmojiPayload): string {
  return `${ROOM_EMOJI_PREFIX}${JSON.stringify(payload)}`;
}

export function parseRoomEmojiMessage(message: string): RoomEmojiPayload | null {
  if (!message.startsWith(ROOM_EMOJI_PREFIX)) return null;
  try {
    const parsed = JSON.parse(message.slice(ROOM_EMOJI_PREFIX.length)) as RoomEmojiPayload;
    if (parsed?.v !== 1 || !parsed.emojiId || !parsed.preview) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function sendZegoRoomEmoji(payload: RoomEmojiPayload): Promise<void> {
  const ZegoUIKit = getZegoUIKit();
  if (!ZegoUIKit || !isZegoInRoom()) {
    throw new Error('Not connected to the audio room');
  }
  await ZegoUIKit.sendInRoomMessage(encodeRoomEmojiPayload(payload));
}
