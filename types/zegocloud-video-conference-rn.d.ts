declare module '@zegocloud/zego-uikit-prebuilt-video-conference-rn' {
  import type { ComponentType } from 'react';

  export interface ZegoVideoConferenceConfig {
    turnOnCameraWhenJoining?: boolean;
    turnOnMicrophoneWhenJoining?: boolean;
    useSpeakerWhenJoining?: boolean;
    onLeave?: () => void;
    onLeaveConfirmation?: () => void | Promise<void>;
    layout?: {
      mode: number;
      config?: {
        addBorderRadiusAndSpacingBetweenView?: boolean;
      };
    };
    bottomMenuBarConfig?: Record<string, unknown>;
    topMenuBarConfig?: Record<string, unknown>;
    [key: string]: unknown;
  }

  export interface ZegoUIKitPrebuiltVideoConferenceProps {
    appID: number;
    appSign: string;
    userID: string;
    userName: string;
    conferenceID: string;
    config?: ZegoVideoConferenceConfig;
    token?: string;
    onRequireNewToken?: () => string | Promise<string>;
  }

  const ZegoUIKitPrebuiltVideoConference: ComponentType<ZegoUIKitPrebuiltVideoConferenceProps>;
  export default ZegoUIKitPrebuiltVideoConference;
}
