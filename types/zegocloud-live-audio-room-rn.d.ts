declare module '@zegocloud/zego-uikit-prebuilt-live-audio-room-rn' {
  import type { ComponentType } from 'react';

  export const ZegoLiveAudioRoomRole: {
    host: number;
    speaker: number;
    audience: number;
  };

  export interface ZegoLiveAudioRoomConfig {
    avatar?: string;
    userInRoomAttributes?: Record<string, string>;
    turnOnMicrophoneWhenJoining?: boolean;
    role?: number;
    takeSeatIndexWhenJoining?: number;
    onUserCountOrPropertyChanged?: (userList: { userID: string }[]) => void;
    onLeaveConfirmation?: () => void;
    onLeave?: () => void;
    bottomMenuBarConfig?: Record<string, unknown>;
    topMenuBarConfig?: Record<string, unknown>;
    [key: string]: unknown;
  }

  export const HOST_DEFAULT_CONFIG: ZegoLiveAudioRoomConfig;
  export const AUDIENCE_DEFAULT_CONFIG: ZegoLiveAudioRoomConfig;

  export interface ZegoUIKitPrebuiltLiveAudioRoomProps {
    appID: number;
    appSign: string;
    userID: string;
    userName: string;
    roomID: string;
    config?: ZegoLiveAudioRoomConfig;
  }

  const ZegoUIKitPrebuiltLiveAudioRoom: ComponentType<ZegoUIKitPrebuiltLiveAudioRoomProps>;
  export default ZegoUIKitPrebuiltLiveAudioRoom;
}
