import type { ChatMessage, Seat, User } from '../types';
import { isZegoNativeModuleLinked } from './zego-native';
import { isZegoInRoom } from './zego-media-control';
import { sanitizeZegoId } from './zego-ids';

export interface ZegoInRoomChatMessage {
  type: string;
  message: string;
  messageID: string;
  sendTime: number;
  sender: {
    userID: string;
    userName: string;
  };
}

function getZegoUIKit() {
  if (!isZegoNativeModuleLinked()) return null;
  try {
    return require('@zegocloud/zego-uikit-rn').default as {
      sendInRoomMessage: (message: string) => Promise<{ messageID?: string }>;
      onInRoomMessageReceived: (
        id: string,
        cb?: (messages: ZegoInRoomChatMessage[]) => void,
      ) => void;
      onInRoomMessageSent: (
        id: string,
        cb?: (errorCode: number, messageID: string) => void,
      ) => void;
      getInRoomMessages: () => ZegoInRoomChatMessage[];
    };
  } catch {
    return null;
  }
}

export function resolveAppUserIdFromZegoUid(
  zegoUid: string,
  currentUser: User,
  seats: Seat[],
): string {
  if (sanitizeZegoId(currentUser.id) === zegoUid) return currentUser.id;
  for (const seat of seats) {
    if (seat.user && sanitizeZegoId(seat.user.id) === zegoUid) {
      return seat.user.id;
    }
  }
  return zegoUid;
}

function lookupUserLevel(userId: string, currentUser: User, seats: Seat[]): number {
  if (userId === currentUser.id) return currentUser.level;
  const seated = seats.find(s => s.user?.id === userId);
  return seated?.user?.level ?? 1;
}

export function mapZegoMessageToChatMessage(
  msg: ZegoInRoomChatMessage,
  currentUser: User,
  seats: Seat[],
): ChatMessage {
  const appUserId = resolveAppUserIdFromZegoUid(msg.sender.userID, currentUser, seats);
  return {
    id: msg.messageID,
    userId: appUserId,
    userName: msg.sender.userName || 'Guest',
    userLevel: lookupUserLevel(appUserId, currentUser, seats),
    text: msg.message,
    type: 'message',
    timestamp: msg.sendTime || Date.now(),
  };
}

export function subscribeZegoRoomChat(
  onMessages: (messages: ZegoInRoomChatMessage[]) => void,
): () => void {
  const ZegoUIKit = getZegoUIKit();
  if (!ZegoUIKit) return () => {};

  const callbackID = 'audio-room-zego-chat';

  ZegoUIKit.onInRoomMessageReceived(callbackID, onMessages);

  ZegoUIKit.onInRoomMessageSent(callbackID, (errorCode, messageID) => {
    if (errorCode > 0 || !messageID) return;
    const match = ZegoUIKit.getInRoomMessages().filter(m => m.messageID === messageID);
    if (match.length > 0) {
      onMessages(match);
    }
  });

  return () => {
    ZegoUIKit.onInRoomMessageReceived(callbackID);
    ZegoUIKit.onInRoomMessageSent(callbackID);
  };
}

export async function sendZegoRoomMessage(text: string): Promise<void> {
  const ZegoUIKit = getZegoUIKit();
  if (!ZegoUIKit || !isZegoInRoom()) {
    throw new Error('Not connected to the audio room');
  }
  await ZegoUIKit.sendInRoomMessage(text);
}
