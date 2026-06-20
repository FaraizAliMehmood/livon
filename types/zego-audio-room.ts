export interface ZegoPrebuiltAudioRoomProps {
  roomId: string;
  userId: string;
  userName: string;
  role: 'host' | 'audience' | 'cohost';
  seatIndex?: number;
  micEnabled?: boolean;
  cameraEnabled?: boolean;
  enableAudio?: boolean;
  onMicChange?: (enabled: boolean) => void;
  onCameraChange?: (enabled: boolean) => void;
  onLeave?: () => void;
  onUserCountChanged?: (count: number) => void;
  style?: object;
  /** Run Zego audio in the background without showing the built-in seat grid or controls. */
  audioOnly?: boolean;
}
