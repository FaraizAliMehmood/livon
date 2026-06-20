import { NativeModules } from 'react-native';

function getZegoExpressModule() {
  return (
    NativeModules.ZegoExpressNativeModule ??
    NativeModules.RCTZegoExpressNativeModule ??
    null
  ) as { prefix?: string } | null;
}

function getZimModule() {
  return (
    NativeModules.ZIMNativeModule ??
    NativeModules.RCTZIMNativeModule ??
    null
  ) as { prefix?: string } | null;
}

/** True when zego-express-engine and zego-zim native modules are linked in the app binary. */
export function isZegoNativeModuleLinked(): boolean {
  const express = getZegoExpressModule();
  const zim = getZimModule();
  return !!(express?.prefix && zim?.prefix);
}
