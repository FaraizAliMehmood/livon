import type { TeenPattiSyncedRound } from './teen-patti-engine';
import { isZegoNativeModuleLinked } from './zego-native';
import { isZegoInRoom } from './zego-media-control';

export const ROOM_TEEN_PATTI_PREFIX = '__livon_teen_patti__:';

export interface RoomTeenPattiRoundPayload extends TeenPattiSyncedRound {
  v: 1;
  kind: 'round';
}

export interface RoomTeenPattiWinPayload {
  v: 1;
  kind: 'win';
  userId: string;
  userName: string;
  userAvatar: string;
  coinsWon: number;
  timestamp: number;
}

export type RoomTeenPattiPayload = RoomTeenPattiRoundPayload | RoomTeenPattiWinPayload;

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

export function encodeRoomTeenPattiPayload(payload: RoomTeenPattiPayload): string {
  return `${ROOM_TEEN_PATTI_PREFIX}${JSON.stringify(payload)}`;
}

export function parseRoomTeenPattiMessage(message: string): RoomTeenPattiPayload | null {
  if (!message.startsWith(ROOM_TEEN_PATTI_PREFIX)) return null;
  try {
    const parsed = JSON.parse(message.slice(ROOM_TEEN_PATTI_PREFIX.length)) as RoomTeenPattiPayload;
    if (parsed?.v !== 1) return null;
    if (parsed.kind === 'round' && parsed.roundId && parsed.players) return parsed;
    if (parsed.kind === 'win' && parsed.userName && typeof parsed.coinsWon === 'number') return parsed;
    return null;
  } catch {
    return null;
  }
}

export async function sendZegoRoomTeenPattiRound(round: TeenPattiSyncedRound): Promise<void> {
  const ZegoUIKit = getZegoUIKit();
  if (!ZegoUIKit || !isZegoInRoom()) {
    throw new Error('Not connected to the audio room');
  }
  const payload: RoomTeenPattiRoundPayload = { v: 1, kind: 'round', ...round };
  await ZegoUIKit.sendInRoomMessage(encodeRoomTeenPattiPayload(payload));
}

export async function sendZegoRoomTeenPattiWin(payload: Omit<RoomTeenPattiWinPayload, 'v' | 'kind'>): Promise<void> {
  const ZegoUIKit = getZegoUIKit();
  if (!ZegoUIKit || !isZegoInRoom()) {
    throw new Error('Not connected to the audio room');
  }
  await ZegoUIKit.sendInRoomMessage(encodeRoomTeenPattiPayload({ v: 1, kind: 'win', ...payload }));
}
