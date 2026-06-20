/**
 * Patches Zego RN packages for Android module names and unhandled promise rejections.
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'node_modules');

const singleReplacements = [
  {
    file: 'zego-express-engine-reactnative/lib/impl/ZegoExpressEngineImpl.js',
    from: 'const { ZegoExpressNativeModule } = NativeModules;',
    to:
      'const ZegoExpressNativeModule = NativeModules.ZegoExpressNativeModule ?? NativeModules.RCTZegoExpressNativeModule;',
  },
  {
    file: 'zego-zim-react-native/lib/impl/ZIMEngine.js',
    from: 'const { ZIMNativeModule } = NativeModules;',
    to: 'const ZIMNativeModule = NativeModules.ZIMNativeModule ?? NativeModules.RCTZIMNativeModule;',
  },
  {
    file: 'zego-zim-react-native/lib/impl/ZIMManager.js',
    from: 'const { ZIMNativeModule } = NativeModules;',
    to: 'const ZIMNativeModule = NativeModules.ZIMNativeModule ?? NativeModules.RCTZIMNativeModule;',
  },
  {
    file: 'zego-zim-react-native/lib/impl/ZIMLogger.js',
    from: 'const { ZIMNativeModule } = NativeModules;',
    to: 'const ZIMNativeModule = NativeModules.ZIMNativeModule ?? NativeModules.RCTZIMNativeModule;',
  },
];

const prebuiltInitPatches = [
  {
    file: '@zegocloud/zego-uikit-prebuilt-live-audio-room-rn/lib/module/index.js',
    from: `      ZegoUIKit.turnCameraOn('', false);
      ZegoUIKit.turnMicrophoneOn('', turnOnMicrophoneWhenJoining);
      ZegoUIKit.setAudioOutputToSpeaker(useSpeakerWhenJoining);
      ZegoUIKit.joinRoom(roomID).then(() => {
        zloginfo('===prebuilt uikit join room success');
        // It is not a callback that executes later, so you can use 'role' field directly
        if (role !== ZegoLiveAudioRoomRole.audience) {
          grantPermissions();
        }
        pluginInit();
      });`,
    to: `      ZegoUIKit.turnCameraOn('', false).catch(() => {});
      ZegoUIKit.turnMicrophoneOn('', turnOnMicrophoneWhenJoining).catch(() => {});
      ZegoUIKit.setAudioOutputToSpeaker(useSpeakerWhenJoining);
      ZegoUIKit.joinRoom(roomID).then(() => {
        zloginfo('===prebuilt uikit join room success');
        // It is not a callback that executes later, so you can use 'role' field directly
        if (role !== ZegoLiveAudioRoomRole.audience) {
          grantPermissions().catch(() => {});
        }
        pluginInit();
      }).catch((err) => {
        zloginfo('===prebuilt uikit join room err', err);
      });`,
  },
  {
    file: '@zegocloud/zego-uikit-prebuilt-live-audio-room-rn/lib/commonjs/index.js',
    from: `      _zegoUikitRn.default.turnCameraOn('', false);
      _zegoUikitRn.default.turnMicrophoneOn('', turnOnMicrophoneWhenJoining);
      _zegoUikitRn.default.setAudioOutputToSpeaker(useSpeakerWhenJoining);
      _zegoUikitRn.default.joinRoom(roomID).then(() => {
        (0, _logger.zloginfo)('===prebuilt uikit join room success');
        // It is not a callback that executes later, so you can use 'role' field directly
        if (role !== _defines.ZegoLiveAudioRoomRole.audience) {
          (0, _utils.grantPermissions)();
        }
        pluginInit();
      });`,
    to: `      _zegoUikitRn.default.turnCameraOn('', false).catch(() => {});
      _zegoUikitRn.default.turnMicrophoneOn('', turnOnMicrophoneWhenJoining).catch(() => {});
      _zegoUikitRn.default.setAudioOutputToSpeaker(useSpeakerWhenJoining);
      _zegoUikitRn.default.joinRoom(roomID).then(() => {
        (0, _logger.zloginfo)('===prebuilt uikit join room success');
        // It is not a callback that executes later, so you can use 'role' field directly
        if (role !== _defines.ZegoLiveAudioRoomRole.audience) {
          (0, _utils.grantPermissions)().catch(() => {});
        }
        pluginInit();
      }).catch((err) => {
        (0, _logger.zloginfo)('===prebuilt uikit join room err', err);
      });`,
  },
  {
    file: '@zegocloud/zego-uikit-prebuilt-live-audio-room-rn/lib/module/index.js',
    from: `    ZegoUIKit.getSignalingPlugin().setUsersInRoomAttributes('avatar', avatar, [userID]);`,
    to: `    ZegoUIKit.getSignalingPlugin().setUsersInRoomAttributes('avatar', avatar, [userID]).catch(() => {});`,
  },
  {
    file: '@zegocloud/zego-uikit-prebuilt-live-audio-room-rn/lib/module/index.js',
    from: `      ZegoUIKit.getSignalingPlugin().setUsersInRoomAttributes(key, userInRoomAttributes[key], [userID]);`,
    to: `      ZegoUIKit.getSignalingPlugin().setUsersInRoomAttributes(key, userInRoomAttributes[key], [userID]).catch(() => {});`,
  },
  {
    file: '@zegocloud/zego-uikit-prebuilt-live-audio-room-rn/lib/commonjs/index.js',
    from: `    _zegoUikitRn.default.getSignalingPlugin().setUsersInRoomAttributes('avatar', avatar, [userID]);`,
    to: `    _zegoUikitRn.default.getSignalingPlugin().setUsersInRoomAttributes('avatar', avatar, [userID]).catch(() => {});`,
  },
  {
    file: '@zegocloud/zego-uikit-prebuilt-live-audio-room-rn/lib/commonjs/index.js',
    from: `      _zegoUikitRn.default.getSignalingPlugin().setUsersInRoomAttributes(key, userInRoomAttributes[key], [userID]);`,
    to: `      _zegoUikitRn.default.getSignalingPlugin().setUsersInRoomAttributes(key, userInRoomAttributes[key], [userID]).catch(() => {});`,
  },
  {
    file: '@zegocloud/zego-uikit-prebuilt-live-audio-room-rn/lib/module/index.js',
    from: `    } else if (config.role == ZegoLiveAudioRoomRole.speaker && hostSeatIndexes.some(item => item === config.takeSeatIndexWhenJoining)) {`,
    to: `    } else if (config.role == ZegoLiveAudioRoomRole.speaker && (config.hostSeatIndexes ?? [0]).some(item => item === config.takeSeatIndexWhenJoining)) {`,
  },
  {
    file: '@zegocloud/zego-uikit-prebuilt-live-audio-room-rn/lib/commonjs/index.js',
    from: `    } else if (config.role == _defines.ZegoLiveAudioRoomRole.speaker && hostSeatIndexes.some(item => item === config.takeSeatIndexWhenJoining)) {`,
    to: `    } else if (config.role == _defines.ZegoLiveAudioRoomRole.speaker && (config.hostSeatIndexes ?? [0]).some(item => item === config.takeSeatIndexWhenJoining)) {`,
  },
];

const zegoDialogDeferPatches = [
  {
    file: '@zegocloud/zego-uikit-prebuilt-live-audio-room-rn/lib/module/services/minimizing_helper.js',
    from: `  notifyZegoDialogTrigger(visable) {
    Object.keys(this._onZegoDialogTriggerCallbackMap).forEach(callbackID => {
      if (this._onZegoDialogTriggerCallbackMap[callbackID]) {
        this._onZegoDialogTriggerCallbackMap[callbackID](visable);
      }
    });
  }`,
    to: `  notifyZegoDialogTrigger(visable) {
    setTimeout(() => {
      Object.keys(this._onZegoDialogTriggerCallbackMap).forEach(callbackID => {
        if (this._onZegoDialogTriggerCallbackMap[callbackID]) {
          this._onZegoDialogTriggerCallbackMap[callbackID](visable);
        }
      });
    }, 0);
  }`,
  },
  {
    file: '@zegocloud/zego-uikit-prebuilt-live-audio-room-rn/lib/commonjs/services/minimizing_helper.js',
    from: `  notifyZegoDialogTrigger(visable) {
    Object.keys(this._onZegoDialogTriggerCallbackMap).forEach(callbackID => {
      if (this._onZegoDialogTriggerCallbackMap[callbackID]) {
        this._onZegoDialogTriggerCallbackMap[callbackID](visable);
      }
    });
  }`,
    to: `  notifyZegoDialogTrigger(visable) {
    setTimeout(() => {
      Object.keys(this._onZegoDialogTriggerCallbackMap).forEach(callbackID => {
        if (this._onZegoDialogTriggerCallbackMap[callbackID]) {
          this._onZegoDialogTriggerCallbackMap[callbackID](visable);
        }
      });
    }, 0);
  }`,
  },
];

const ZEGO_NATIVE_JAVA =
  'zego-express-engine-reactnative/android/src/main/java/im/zego/reactnative/RCTZegoExpressNativeModule.java';

const zegoFabricHelper = `
    private interface ZegoViewRunnable {
        void run(View nativeView);
    }

    private void addUIBlockForViewTag(final int viewTag, final ZegoViewRunnable runnable) {
        com.facebook.react.bridge.UIManager uiManager =
            com.facebook.react.uimanager.UIManagerHelper.getUIManagerForReactTag(this.reactContext, viewTag);
        if (uiManager instanceof com.facebook.react.fabric.FabricUIManager) {
            ((com.facebook.react.fabric.FabricUIManager) uiManager).addUIBlock(resolver -> {
                View nativeView = (View) resolver.resolveView(viewTag);
                if (nativeView != null) {
                    runnable.run(nativeView);
                }
            });
            return;
        }
        UIManagerModule uiMgr = this.reactContext.getNativeModule(UIManagerModule.class);
        if (uiMgr != null) {
            uiMgr.addUIBlock(nativeViewHierarchyManager -> {
                View nativeView = nativeViewHierarchyManager.resolveView(viewTag);
                if (nativeView != null) {
                    runnable.run(nativeView);
                }
            });
        }
    }

`;

const zegoFabricBlockPatches = [
  {
    from: `        if(view != null) {
            final int viewTag = view.getInt("reactTag");
            UIManagerModule uiMgr = this.reactContext.getNativeModule(UIManagerModule.class);
            uiMgr.addUIBlock(new UIBlock() {
                @Override
                public void execute(NativeViewHierarchyManager nativeViewHierarchyManager) {
                    View nativeView = nativeViewHierarchyManager.resolveView(viewTag);
                    ZegoCanvas canvas = null;
                    boolean alphaBlend = view.hasKey("alphaBlend") && view.getBoolean("alphaBlend");

                    if(nativeView instanceof ZegoSurfaceView) {
                        ZegoSurfaceView sv = (ZegoSurfaceView)nativeView;
                        canvas = new ZegoCanvas(sv.getView());
                        if (alphaBlend) {
                            sv.setPixelFormat(PixelFormat.TRANSLUCENT);
                            sv.setZOrderOnTop(true);
                        }
                    } else if(nativeView instanceof TextureView) {
                        canvas = new ZegoCanvas(nativeView);
                        if (alphaBlend) {
                            ((TextureView) nativeView).setOpaque(false);
                        }
                    }

                    if (canvas != null) {
                        canvas.viewMode = ZegoViewMode.getZegoViewMode(view.getInt("viewMode"));
                        canvas.backgroundColor = view.getInt("backgroundColor");
                        canvas.alphaBlend = alphaBlend;
                    }

                    ZegoExpressEngine.getEngine().startPreview(canvas, ZegoPublishChannel.getZegoPublishChannel(channel));

                    promise.resolve(null);
                }
            });
        } else {`,
    to: `        if(view != null) {
            final int viewTag = view.getInt("reactTag");
            addUIBlockForViewTag(viewTag, nativeView -> {
                ZegoCanvas canvas = null;
                boolean alphaBlend = view.hasKey("alphaBlend") && view.getBoolean("alphaBlend");

                if(nativeView instanceof ZegoSurfaceView) {
                    ZegoSurfaceView sv = (ZegoSurfaceView)nativeView;
                    canvas = new ZegoCanvas(sv.getView());
                    if (alphaBlend) {
                        sv.setPixelFormat(PixelFormat.TRANSLUCENT);
                        sv.setZOrderOnTop(true);
                    }
                } else if(nativeView instanceof TextureView) {
                    canvas = new ZegoCanvas(nativeView);
                    if (alphaBlend) {
                        ((TextureView) nativeView).setOpaque(false);
                    }
                }

                if (canvas != null) {
                    canvas.viewMode = ZegoViewMode.getZegoViewMode(view.getInt("viewMode"));
                    canvas.backgroundColor = view.getInt("backgroundColor");
                    canvas.alphaBlend = alphaBlend;
                }

                ZegoExpressEngine.getEngine().startPreview(canvas, ZegoPublishChannel.getZegoPublishChannel(channel));

                promise.resolve(null);
            });
        } else {`,
  },
  {
    from: `        if (view != null) {
            final int viewTag = view.getInt("reactTag");
            UIManagerModule uiMgr = this.reactContext.getNativeModule(UIManagerModule.class);
            final ZegoPlayerConfig finalConfigObj = configObj;
            uiMgr.addUIBlock(new UIBlock() {
                @Override
                public void execute(NativeViewHierarchyManager nativeViewHierarchyManager) {
                    View nativeView = nativeViewHierarchyManager.resolveView(viewTag);
                    ZegoCanvas canvas = null;

                    boolean alphaBlend = view.hasKey("alphaBlend") && view.getBoolean("alphaBlend");

                    if(nativeView instanceof ZegoSurfaceView) {
                        ZegoSurfaceView sv = (ZegoSurfaceView)nativeView;
                        canvas = new ZegoCanvas(sv.getView());
                        if (alphaBlend) {
                            sv.setPixelFormat(PixelFormat.TRANSLUCENT);
                            sv.setZOrderOnTop(true);
                        }
                    } else if(nativeView instanceof TextureView) {
                        canvas = new ZegoCanvas(nativeView);
                        if (alphaBlend) {
                            ((TextureView) nativeView).setOpaque(false);
                        }
                    }

                    if (canvas != null) {
                        canvas.viewMode = ZegoViewMode.getZegoViewMode(view.getInt("viewMode"));
                        canvas.backgroundColor = view.getInt("backgroundColor");
                        canvas.alphaBlend = alphaBlend;
                    }

                    ZegoExpressEngine.getEngine().startPlayingStream(streamID, canvas, finalConfigObj);
                    promise.resolve(null);
                }
            });
        } else {`,
    to: `        if (view != null) {
            final int viewTag = view.getInt("reactTag");
            final ZegoPlayerConfig finalConfigObj = configObj;
            addUIBlockForViewTag(viewTag, nativeView -> {
                ZegoCanvas canvas = null;

                boolean alphaBlend = view.hasKey("alphaBlend") && view.getBoolean("alphaBlend");

                if(nativeView instanceof ZegoSurfaceView) {
                    ZegoSurfaceView sv = (ZegoSurfaceView)nativeView;
                    canvas = new ZegoCanvas(sv.getView());
                    if (alphaBlend) {
                        sv.setPixelFormat(PixelFormat.TRANSLUCENT);
                        sv.setZOrderOnTop(true);
                    }
                } else if(nativeView instanceof TextureView) {
                    canvas = new ZegoCanvas(nativeView);
                    if (alphaBlend) {
                        ((TextureView) nativeView).setOpaque(false);
                    }
                }

                if (canvas != null) {
                    canvas.viewMode = ZegoViewMode.getZegoViewMode(view.getInt("viewMode"));
                    canvas.backgroundColor = view.getInt("backgroundColor");
                    canvas.alphaBlend = alphaBlend;
                }

                ZegoExpressEngine.getEngine().startPlayingStream(streamID, canvas, finalConfigObj);
                promise.resolve(null);
            });
        } else {`,
  },
  {
    from: `        final int viewTag = view.getInt("reactTag");
        UIManagerModule uiMgr = this.reactContext.getNativeModule(UIManagerModule.class);
        uiMgr.addUIBlock(new UIBlock() {
            @Override
            public void execute(NativeViewHierarchyManager nativeViewHierarchyManager) {
                View nativeView = nativeViewHierarchyManager.resolveView(viewTag);
                ZegoCanvas canvas = null;
                boolean alphaBlend = view.hasKey("alphaBlend") && view.getBoolean("alphaBlend");

                if(nativeView instanceof ZegoSurfaceView) {
                    ZegoSurfaceView sv = (ZegoSurfaceView)nativeView;
                    canvas = new ZegoCanvas(sv.getView());
                    if (alphaBlend) {
                        sv.setPixelFormat(PixelFormat.TRANSLUCENT);
                        sv.setZOrderOnTop(true);
                    }
                } else if(nativeView instanceof TextureView) {
                    canvas = new ZegoCanvas(nativeView);
                    if (alphaBlend) {
                        ((TextureView) nativeView).setOpaque(false);
                    }
                }

                if (canvas != null) {
                    canvas.viewMode = ZegoViewMode.getZegoViewMode(view.getInt("viewMode"));
                    canvas.backgroundColor = view.getInt("backgroundColor");
                    canvas.alphaBlend = alphaBlend;
                }

                ZegoMediaPlayer mediaPlayer = mediaPlayerMap.get(index);
                if(mediaPlayer != null) {
                    mediaPlayer.setPlayerCanvas(canvas);
                }

                promise.resolve(null);
            }
        });`,
    to: `        final int viewTag = view.getInt("reactTag");
        addUIBlockForViewTag(viewTag, nativeView -> {
            ZegoCanvas canvas = null;
            boolean alphaBlend = view.hasKey("alphaBlend") && view.getBoolean("alphaBlend");

            if(nativeView instanceof ZegoSurfaceView) {
                ZegoSurfaceView sv = (ZegoSurfaceView)nativeView;
                canvas = new ZegoCanvas(sv.getView());
                if (alphaBlend) {
                    sv.setPixelFormat(PixelFormat.TRANSLUCENT);
                    sv.setZOrderOnTop(true);
                }
            } else if(nativeView instanceof TextureView) {
                canvas = new ZegoCanvas(nativeView);
                if (alphaBlend) {
                    ((TextureView) nativeView).setOpaque(false);
                }
            }

            if (canvas != null) {
                canvas.viewMode = ZegoViewMode.getZegoViewMode(view.getInt("viewMode"));
                canvas.backgroundColor = view.getInt("backgroundColor");
                canvas.alphaBlend = alphaBlend;
            }

            ZegoMediaPlayer mediaPlayer = mediaPlayerMap.get(index);
            if(mediaPlayer != null) {
                mediaPlayer.setPlayerCanvas(canvas);
            }

            promise.resolve(null);
        });`,
  },
];

function applyPatch({ file, from, to }) {
  const filePath = path.join(root, file);
  if (!fs.existsSync(filePath)) {
    console.warn(`[patch-zego] Skipped missing file: ${file}`);
    return;
  }

  const source = fs.readFileSync(filePath, 'utf8');
  if (source.includes(to)) {
    console.log(`[patch-zego] Already patched: ${file}`);
    return;
  }
  if (!source.includes(from)) {
    console.warn(`[patch-zego] Pattern not found in ${file}`);
    return;
  }

  fs.writeFileSync(filePath, source.replace(from, to), 'utf8');
  console.log(`[patch-zego] Patched: ${file}`);
}

function patchZegoFabricUIManager() {
  const filePath = path.join(root, ZEGO_NATIVE_JAVA);
  if (!fs.existsSync(filePath)) {
    console.warn(`[patch-zego] Skipped missing file: ${ZEGO_NATIVE_JAVA}`);
    return;
  }

  let source = fs.readFileSync(filePath, 'utf8');
  if (source.includes('addUIBlockForViewTag')) {
    console.log(`[patch-zego] Already patched: ${ZEGO_NATIVE_JAVA}`);
    return;
  }

  const helperAnchor = '    @ReactMethod\n    public void startPreview(final ReadableMap view, final int channel, final Promise promise) {';
  if (!source.includes(helperAnchor)) {
    console.warn(`[patch-zego] Helper anchor not found in ${ZEGO_NATIVE_JAVA}`);
    return;
  }

  source = source.replace(helperAnchor, `${zegoFabricHelper}${helperAnchor}`);

  for (const patch of zegoFabricBlockPatches) {
    if (!source.includes(patch.from)) {
      console.warn(`[patch-zego] Fabric block pattern not found in ${ZEGO_NATIVE_JAVA}`);
      return;
    }
    source = source.replace(patch.from, patch.to);
  }

  fs.writeFileSync(filePath, source, 'utf8');
  console.log(`[patch-zego] Patched Fabric UIManager: ${ZEGO_NATIVE_JAVA}`);
}

for (const patch of singleReplacements) {
  applyPatch(patch);
}
for (const patch of prebuiltInitPatches) {
  applyPatch(patch);
}
for (const patch of zegoDialogDeferPatches) {
  applyPatch(patch);
}
patchZegoFabricUIManager();

const svgaPlayerPatches = [
  {
    file: '@jayming/svga-player-rn/android/build.gradle',
    from: '  implementation "com.github.yyued:SVGAPlayer-Android:2.6.1"',
    to: `  implementation("com.github.yyued:SVGAPlayer-Android:2.6.1") {
    exclude group: 'org.jetbrains.kotlin', module: 'kotlin-android-extensions-runtime'
  }`,
  },
  {
    file: '@jayming/svga-player-rn/android/src/main/java/com/svgaplayer/RNSvgaPlayer.kt',
    from: `        val context = getContext() as ThemedReactContext
        val dispatcher = UIManagerHelper.getEventDispatcherForReactTag(context, id)
        val surfaceId = UIManagerHelper.getSurfaceId(this@RNSvgaPlayer)`,
    to: `        val context = getContext() as ThemedReactContext
        val dispatcher = UIManagerHelper.getEventDispatcher(context)
        val surfaceId = UIManagerHelper.getSurfaceId(this@RNSvgaPlayer)`,
  },
  {
    file: '@jayming/svga-player-rn/android/src/main/java/com/svgaplayer/RNSvgaPlayer.kt',
    from: `  protected fun dispatchEvent(event: Event<*>) {
    val context = getContext() as ThemedReactContext
    val dispatcher = UIManagerHelper.getEventDispatcherForReactTag(context, id)
    dispatcher?.dispatchEvent(event)
  }`,
    to: `  protected fun dispatchEvent(event: Event<*>) {
    val context = getContext() as ThemedReactContext
    val dispatcher = UIManagerHelper.getEventDispatcher(context)
    dispatcher?.dispatchEvent(event)
  }`,
  },
  {
    file: '@jayming/svga-player-rn/android/src/main/java/com/svgaplayer/RNSvgaPlayerManager.kt',
    from: `          val errorEvent = TopErrorEvent(surfaceId, view.id, errorData)
          val dispatcher = UIManagerHelper.getEventDispatcherForReactTag(context as ThemedReactContext, view.id)
          dispatcher?.dispatchEvent(errorEvent)`,
    to: `          val errorEvent = TopErrorEvent(surfaceId, view.id, errorData)
          val dispatcher = UIManagerHelper.getEventDispatcher(context as ThemedReactContext)
          dispatcher?.dispatchEvent(errorEvent)`,
  },
  {
    file: '@jayming/svga-player-rn/android/src/main/java/com/svgaplayer/RNSvgaPlayerManager.kt',
    from: `          val loadedEvent = TopLoadedEvent(surfaceId, view.id, loadedData)
          val dispatcher = UIManagerHelper.getEventDispatcherForReactTag(context as ThemedReactContext, view.id)
          dispatcher?.dispatchEvent(loadedEvent)`,
    to: `          val loadedEvent = TopLoadedEvent(surfaceId, view.id, loadedData)
          val dispatcher = UIManagerHelper.getEventDispatcher(context as ThemedReactContext)
          dispatcher?.dispatchEvent(loadedEvent)`,
  },
];

for (const patch of svgaPlayerPatches) {
  applyPatch(patch);
}
