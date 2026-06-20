/** Zego userID, userName, and roomID may only contain letters, numbers, and underscores. */
export function sanitizeZegoId(value: string, fallback = 'user'): string {
  const sanitized = value.replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 64);
  return sanitized.length > 0 ? sanitized : fallback;
}

export function zegoRoomIdFromPartyId(partyRoomId: string): string {
  return sanitizeZegoId(`party_${partyRoomId}`, 'party_room');
}
