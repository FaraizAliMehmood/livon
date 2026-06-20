import { Alert, Platform } from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';

export function copyText(text: string, successMessage = 'Copied to clipboard'): void {
  Clipboard.setString(text);
  if (Platform.OS === 'web') {
    console.log('[Clipboard]', successMessage, text);
    return;
  }
  Alert.alert('Copied', successMessage);
}

export function formatRoomId(roomId: string, visibleChars = 8): string {
  if (roomId.length <= visibleChars + 3) return roomId;
  return `${roomId.slice(0, visibleChars)}…`;
}
