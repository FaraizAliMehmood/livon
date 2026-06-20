export type ZegoScenario = 'live_streaming' | 'audio_room' | 'video_call' | 'audio_call' | 'pk_battle';

export interface ZegoRoomConfig {
  appId: string;
  appSign?: string;
  serverUrl: string;
  token?: string;
  roomId: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  scenario: ZegoScenario;
  role: 'host' | 'audience' | 'cohost';
  maxSeats?: number;
  enableVideo?: boolean;
  enableAudio?: boolean;
  showFullUI?: boolean;
  sdkUrls?: string[];
}

export function generateZegoWebViewHTML(config: ZegoRoomConfig): string {
  const {
    appId,
    appSign = '',
    serverUrl = '',
    roomId,
    userId,
    userName,
    userAvatar,
    scenario,
    role,
    maxSeats = 1,
    enableVideo = true,
    enableAudio = true,
    showFullUI = false,
    sdkUrls = [
      'https://unpkg.com/@zegocloud/zego-uikit-prebuilt@2.14.0/zego-uikit-prebuilt.js',
      'https://cdn.jsdelivr.net/npm/@zegocloud/zego-uikit-prebuilt@2.14.0/zego-uikit-prebuilt.js',
    ],
  } = config;

  const sdkUrlsJson = JSON.stringify(sdkUrls);

  const isAudioOnly = !showFullUI && (scenario === 'audio_room' || scenario === 'audio_call' || !enableVideo);
  const isCall = scenario === 'video_call' || scenario === 'audio_call';
  const isPK = scenario === 'pk_battle';

  const zegoRole = role === 'host' ? 'Host' : role === 'cohost' ? 'Cohost' : 'Audience';

  const layoutMode = isCall ? 'Grid' : isPK ? 'Grid' : 'Float';

  const themeColor = isPK ? '#FF2D55' : scenario === 'audio_room' ? '#7B2FFF' : '#FF2D55';

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>ZegoCloud Room</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: 100%; height: 100%; overflow: hidden; background: #0B0B1A; }
    #root { width: 100%; height: 100%; }
    .zego-loading {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      position: absolute; inset: 0; z-index: 20;
      width: 100%; height: 100%; background: #0B0B1A; color: #fff; font-family: -apple-system, sans-serif;
    }
    .zego-loading-spinner {
      width: 40px; height: 40px; border: 3px solid rgba(255,255,255,0.1);
      border-top-color: ${themeColor}; border-radius: 50%;
      animation: spin 0.8s linear infinite; margin-bottom: 16px;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .zego-loading-text { font-size: 14px; color: rgba(255,255,255,0.6); }
    .zego-error {
      display: none; flex-direction: column; align-items: center; justify-content: center;
      width: 100%; height: 100%; background: #0B0B1A; color: #fff; font-family: -apple-system, sans-serif;
      padding: 24px; text-align: center;
    }
    .zego-error-icon { font-size: 48px; margin-bottom: 16px; }
    .zego-error-title { font-size: 18px; font-weight: 700; margin-bottom: 8px; }
    .zego-error-msg { font-size: 13px; color: rgba(255,255,255,0.5); margin-bottom: 20px; line-height: 1.5; }
    .zego-error-btn {
      background: ${themeColor}; color: #fff; border: none; padding: 12px 32px;
      border-radius: 24px; font-size: 14px; font-weight: 600; cursor: pointer;
    }
    .zego-status-bar {
      position: fixed; top: 0; left: 0; right: 0; height: 3px; z-index: 9999;
      background: linear-gradient(90deg, ${themeColor}, #FFD700);
      transform: scaleX(0); transform-origin: left; transition: transform 0.3s;
    }
    .zego-status-bar.connected { transform: scaleX(1); background: #34C759; }
    .zego-status-bar.connecting { animation: progress 1.5s ease-in-out infinite; }
    @keyframes progress {
      0% { transform: scaleX(0); } 50% { transform: scaleX(0.7); } 100% { transform: scaleX(0); }
    }
    .zego-audio-overlay {
      position: fixed; top: 0; left: 0; right: 0; bottom: 0; z-index: 1;
      background: linear-gradient(180deg, #1A0A30 0%, #0D0D2B 50%, #0B0B1A 100%);
      display: ${showFullUI ? 'none' : isAudioOnly && !isCall ? 'flex' : 'none'};
      flex-direction: column; align-items: center; justify-content: center;
      pointer-events: none;
    }
    .zego-audio-wave {
      width: 120px; height: 120px; border-radius: 60px;
      border: 2px solid rgba(123,47,255,0.3); position: relative;
      display: flex; align-items: center; justify-content: center;
    }
    .zego-audio-wave::before, .zego-audio-wave::after {
      content: ''; position: absolute; border-radius: 50%;
      border: 1px solid rgba(123,47,255,0.15);
    }
    .zego-audio-wave::before { width: 150px; height: 150px; animation: pulse 2s ease-in-out infinite; }
    .zego-audio-wave::after { width: 180px; height: 180px; animation: pulse 2s ease-in-out infinite 0.5s; }
    @keyframes pulse { 0%,100% { opacity: 0.3; transform: scale(1); } 50% { opacity: 0.8; transform: scale(1.05); } }
    .zego-audio-icon { font-size: 40px; }
    .zego-audio-label {
      margin-top: 20px; font-size: 14px; color: rgba(255,255,255,0.5);
      font-family: -apple-system, sans-serif; letter-spacing: 1px;
    }
  </style>
</head>
<body>
  <div class="zego-status-bar" id="statusBar"></div>
  <div class="zego-audio-overlay" id="audioOverlay">
    <div class="zego-audio-wave">
      <span class="zego-audio-icon">${isAudioOnly ? '🎙️' : '📹'}</span>
    </div>
    <div class="zego-audio-label">${scenario === 'audio_room' ? 'AUDIO ROOM ACTIVE' : 'CONNECTED'}</div>
  </div>
  <div id="zego-shell" style="position:relative;width:100%;height:100%;overflow:hidden;">
    <div id="zego-container" style="width:100%;height:100%;"></div>
    <div class="zego-loading" id="loading">
      <div class="zego-loading-spinner"></div>
      <div class="zego-loading-text">Connecting to room...</div>
    </div>
  </div>
  <div class="zego-error" id="errorView">
    <div class="zego-error-icon">⚠️</div>
    <div class="zego-error-title">Connection Failed</div>
    <div class="zego-error-msg" id="errorMsg">Unable to connect to the room. Please check your network and try again.</div>
    <button class="zego-error-btn" onclick="retryConnection()">Retry</button>
  </div>

  <script>
    var appID = ${parseInt(appId, 10) || 0};
    var appSign = "${appSign}";
    var serverURL = "${serverUrl}";
    var roomID = "${roomId}";
    var userID = "${userId}";
    var userName = "${userName}";
    var userAvatar = "${userAvatar || ''}";
    var zegoRole = "${zegoRole}";
    var maxSeatsNum = ${maxSeats};
    var isAudioOnly = ${isAudioOnly};
    var isCallMode = ${isCall};
    var isPKMode = ${isPK};
    var layoutMode = "${layoutMode}";
    var zegoSdkUrls = ${sdkUrlsJson};

    function sendToRN(type, data) {
      try {
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: type, data: data }));
        }
      } catch(e) { console.log('sendToRN error:', e); }
    }

    function hideLoading() {
      var loading = document.getElementById('loading');
      if (loading) loading.style.display = 'none';
    }

    function showError(msg) {
      hideLoading();
      document.getElementById('errorView').style.display = 'flex';
      if (msg) document.getElementById('errorMsg').textContent = msg;
      sendToRN('error', { message: msg || 'Connection failed' });
    }

    function showConnected() {
      var bar = document.getElementById('statusBar');
      bar.className = 'zego-status-bar connected';
      setTimeout(function() { bar.style.display = 'none'; }, 2000);
      sendToRN('connected', { roomId: roomID });
    }

    function retryConnection() {
      document.getElementById('errorView').style.display = 'none';
      var loading = document.getElementById('loading');
      if (loading) loading.style.display = 'flex';
      var container = document.getElementById('zego-container');
      if (container) container.innerHTML = '';
      if (typeof ZegoUIKitPrebuilt !== 'undefined') {
        initZego();
      } else {
        loadZegoSdk(0);
      }
    }

    var joinTimeoutId = null;

    function startJoinTimeout() {
      if (joinTimeoutId) clearTimeout(joinTimeoutId);
      joinTimeoutId = setTimeout(function() {
        showError('Room connection timed out. Check microphone permission and try again.');
      }, 25000);
    }

    function clearJoinTimeout() {
      if (joinTimeoutId) {
        clearTimeout(joinTimeoutId);
        joinTimeoutId = null;
      }
    }

    function initZego() {
      var bar = document.getElementById('statusBar');
      bar.className = 'zego-status-bar connecting';

      if (!appID || appID === 0) {
        showError('ZegoCloud App ID is not configured. Please set it up in the Admin Panel.');
        return;
      }

      try {
        if (typeof ZegoUIKitPrebuilt === 'undefined') {
          showError('ZegoCloud SDK failed to load. Please check your internet connection.');
          return;
        }

        var kitToken = ZegoUIKitPrebuilt.generateKitTokenForTest(
          appID, appSign, roomID, userID, userName
        );

        var zp = ZegoUIKitPrebuilt.create(kitToken);

        var config = {
          container: document.getElementById('zego-container'),
          scenario: {},
          turnOnMicrophoneWhenJoining: ${scenario === 'audio_room' ? 'false' : enableAudio},
          turnOnCameraWhenJoining: false,
          showMyCameraToggleButton: ${scenario !== 'audio_room'},
          showMyMicrophoneToggleButton: true,
          showAudioVideoSettingsButton: true,
          showScreenSharingButton: false,
          showTextChat: false,
          showUserList: false,
          showRoomDetailsButton: false,
          showLeavingView: false,
          maxUsers: ${maxSeats + 50},
          layout: 'Auto',
          showLayoutButton: false,
          showNonVideoUser: true,
          showOnlyAudioUser: true,
          showPreJoinView: false,
          autoHideFooter: false,
          videoResolutionDefault: '360p',
          useFrontFacingCamera: true,
          onJoinRoom: function() {
            clearJoinTimeout();
            console.log('[ZegoCloud] Joined room:', roomID);
            hideLoading();
            showConnected();
            sendToRN('joined', { roomId: roomID, userId: userID });
          },
          onLeaveRoom: function() {
            clearJoinTimeout();
            console.log('[ZegoCloud] Left room:', roomID);
            sendToRN('left', { roomId: roomID });
          },
          onYouRemovedFromRoom: function() {
            clearJoinTimeout();
            showError('You were removed from the room.');
          },
          onUserJoin: function(users) {
            console.log('[ZegoCloud] Users joined:', users.length);
            sendToRN('userJoined', { users: users.map(function(u) { return { id: u.userID, name: u.userName }; }) });
          },
          onUserLeave: function(users) {
            console.log('[ZegoCloud] Users left:', users.length);
            sendToRN('userLeft', { users: users.map(function(u) { return { id: u.userID, name: u.userName }; }) });
          },
        };

        if (isCallMode) {
          config.scenario = { mode: ZegoUIKitPrebuilt.OneONoneCall };
          config.showPreJoinView = false;
        } else if (isPKMode) {
          config.scenario = { mode: ZegoUIKitPrebuilt.LiveStreaming, config: { role: zegoRole === 'Host' ? ZegoUIKitPrebuilt.Host : ZegoUIKitPrebuilt.Audience } };
        } else {
          var liveRole = zegoRole === 'Host'
            ? ZegoUIKitPrebuilt.Host
            : zegoRole === 'Cohost'
              ? ZegoUIKitPrebuilt.Cohost
              : ZegoUIKitPrebuilt.Audience;
          config.scenario = { mode: ZegoUIKitPrebuilt.LiveStreaming, config: { role: liveRole } };
        }

        startJoinTimeout();
        zp.joinRoom(config);
        window.__zegoCmd = function(payload) {
          var data = typeof payload === 'string' ? JSON.parse(payload) : payload;
          if (!data || !data.cmd) return;
          try {
            if (data.cmd === 'mic') {
              if (typeof ZegoUIKit !== 'undefined' && ZegoUIKit.turnMicrophoneOn) {
                ZegoUIKit.turnMicrophoneOn(userID, !!data.on);
              } else if (typeof ZegoUIKitPrebuilt !== 'undefined' && ZegoUIKitPrebuilt.turnMicrophoneOn) {
                ZegoUIKitPrebuilt.turnMicrophoneOn(!!data.on);
              }
            } else if (data.cmd === 'camera') {
              if (typeof ZegoUIKit !== 'undefined' && ZegoUIKit.turnCameraOn) {
                ZegoUIKit.turnCameraOn(userID, !!data.on);
              } else if (typeof ZegoUIKitPrebuilt !== 'undefined' && ZegoUIKitPrebuilt.turnCameraOn) {
                ZegoUIKitPrebuilt.turnCameraOn(!!data.on);
              }
            }
          } catch (err) {
            console.log('[ZegoCloud] Control error:', err);
          }
        };

      } catch(e) {
        clearJoinTimeout();
        console.error('[ZegoCloud] Init error:', e);
        showError('Failed to initialize: ' + (e.message || 'Unknown error'));
      }
    }

    function bootZego() {
      sendToRN('loading', { roomId: roomID });
      if (typeof ZegoUIKitPrebuilt === 'undefined') {
        showError('ZegoCloud SDK failed to load. Please check your internet connection.');
        return;
      }
      initZego();
    }

    function loadZegoSdk(index) {
      if (typeof ZegoUIKitPrebuilt !== 'undefined') {
        bootZego();
        return;
      }
      if (!zegoSdkUrls || index >= zegoSdkUrls.length) {
        showError('ZegoCloud SDK failed to load. Please check your internet connection.');
        return;
      }
      var script = document.createElement('script');
      script.src = zegoSdkUrls[index];
      script.async = true;
      script.onload = function() {
        if (typeof ZegoUIKitPrebuilt !== 'undefined') {
          bootZego();
        } else {
          loadZegoSdk(index + 1);
        }
      };
      script.onerror = function() {
        loadZegoSdk(index + 1);
      };
      document.head.appendChild(script);
    }

    loadZegoSdk(0);
  </script>
</body>
</html>`;
}

export function generateZegoCallHTML(config: {
  appId: string;
  appSign?: string;
  roomId: string;
  userId: string;
  userName: string;
  callType: 'video' | 'audio';
}): string {
  const { appId, appSign = '', roomId, userId, userName, callType } = config;
  const isVideo = callType === 'video';

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>ZegoCloud Call</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: 100%; height: 100%; overflow: hidden; background: #0B0B1A; }
    #call-root { width: 100%; height: 100%; }
    .call-loading {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      width: 100%; height: 100%; background: linear-gradient(180deg, #1A0A30, #0D0D2B, #0B0B1A);
      color: #fff; font-family: -apple-system, sans-serif;
    }
    .call-spinner {
      width: 48px; height: 48px; border: 3px solid rgba(255,255,255,0.1);
      border-top-color: ${isVideo ? '#0A84FF' : '#34C759'}; border-radius: 50%;
      animation: spin 0.8s linear infinite; margin-bottom: 16px;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .call-text { font-size: 15px; color: rgba(255,255,255,0.7); font-weight: 500; }
    .call-subtext { font-size: 12px; color: rgba(255,255,255,0.35); margin-top: 8px; }
  </style>
</head>
<body>
  <div id="call-root">
    <div class="call-loading">
      <div class="call-spinner"></div>
      <div class="call-text">Starting ${isVideo ? 'Video' : 'Audio'} Call...</div>
      <div class="call-subtext">Connecting to ZegoCloud</div>
    </div>
  </div>

  <script src="https://unpkg.com/@zegocloud/zego-uikit-prebuilt/zego-uikit-prebuilt.js"></script>
  <script>
    function sendToRN(type, data) {
      try {
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: type, data: data }));
        }
      } catch(e) {}
    }

    try {
      var appID = ${parseInt(appId, 10) || 0};
      var appSign = "${appSign}";
      if (!appID) {
        sendToRN('error', { message: 'App ID not configured' });
      } else if (typeof ZegoUIKitPrebuilt !== 'undefined') {
        var kitToken = ZegoUIKitPrebuilt.generateKitTokenForTest(
          appID, appSign, "${roomId}", "${userId}", "${userName}"
        );
        var zp = ZegoUIKitPrebuilt.create(kitToken);
        zp.joinRoom({
          container: document.getElementById('call-root'),
          scenario: { mode: ZegoUIKitPrebuilt.OneONoneCall },
          turnOnMicrophoneWhenJoining: true,
          turnOnCameraWhenJoining: ${isVideo},
          showMyCameraToggleButton: ${isVideo},
          showMyMicrophoneToggleButton: true,
          showAudioVideoSettingsButton: false,
          showScreenSharingButton: false,
          showTextChat: false,
          showUserList: false,
          showPreJoinView: false,
          videoResolutionDefault: '360p',
          onJoinRoom: function() {
            sendToRN('callStarted', { roomId: "${roomId}", type: "${callType}" });
          },
          onLeaveRoom: function() {
            sendToRN('callEnded', { roomId: "${roomId}" });
          },
        });
      } else {
        sendToRN('error', { message: 'SDK not loaded' });
      }
    } catch(e) {
      sendToRN('error', { message: e.message || 'Init failed' });
    }
  </script>
</body>
</html>`;
}
