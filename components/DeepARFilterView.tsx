import React, { useMemo, useRef, useCallback, useEffect } from 'react';
import { View, StyleSheet, Platform, Text, ActivityIndicator } from 'react-native';
import { WebView } from 'react-native-webview';
import type { WebViewMessageEvent } from 'react-native-webview';
import { DEEPAR_LICENSE_KEY, DEEPAR_EFFECTS } from '../constants/deepar';

interface DeepARFilterViewProps {
  effectId: string | null;
  facing?: 'user' | 'environment';
  style?: object;
  onReady?: () => void;
  onError?: (message: string) => void;
}

function buildHTML(licenseKey: string, facing: 'user' | 'environment') {
  const effectsJSON = JSON.stringify(
    DEEPAR_EFFECTS.filter(e => e.url).map(e => ({ id: e.id, url: e.url }))
  );

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />
<style>
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #000; overflow: hidden; }
  #deepar-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; background: #000; }
  #status { position: absolute; bottom: 12px; left: 12px; right: 12px; color: rgba(255,255,255,0.85); font: 500 12px -apple-system, system-ui, sans-serif; text-align: center; text-shadow: 0 1px 2px rgba(0,0,0,0.6); pointer-events: none; }
  #overlay { position: absolute; inset: 0; display:flex; align-items:center; justify-content:center; color:#fff; font: 600 14px -apple-system, system-ui, sans-serif; background: rgba(0,0,0,0.35); }
  .spinner { width: 28px; height: 28px; border: 3px solid rgba(255,255,255,0.2); border-top-color: #FF2D55; border-radius: 50%; animation: spin 1s linear infinite; margin-right: 10px; }
  @keyframes spin { to { transform: rotate(360deg); } }
</style>
</head>
<body>
  <canvas id="deepar-canvas"></canvas>
  <div id="overlay"><div class="spinner"></div><span id="overlay-text">Loading beauty filters...</span></div>
  <div id="status"></div>
  <script type="module">
    const EFFECTS = ${effectsJSON};
    const LICENSE = ${JSON.stringify(licenseKey)};
    const FACING = ${JSON.stringify(facing)};
    const overlay = document.getElementById('overlay');
    const overlayText = document.getElementById('overlay-text');
    const statusEl = document.getElementById('status');
    const canvas = document.getElementById('deepar-canvas');
    let deepAR = null;
    let currentEffectId = null;

    function post(type, payload) {
      try {
        const msg = JSON.stringify({ type, data: payload || {} });
        if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(msg);
      } catch (e) {}
    }

    function setStatus(t) { statusEl.textContent = t || ''; }
    function hideOverlay() { overlay.style.display = 'none'; }
    function showOverlay(t) { overlayText.textContent = t; overlay.style.display = 'flex'; }

    async function init() {
      try {
        showOverlay('Loading DeepAR engine...');
        const mod = await import('https://cdn.jsdelivr.net/npm/deepar@5.6.5/+esm');
        const deepar = mod.default ?? mod;

        showOverlay('Initializing filters...');
        deepAR = await deepar.initialize({
          licenseKey: LICENSE,
          canvas: canvas,
          additionalOptions: {
            cameraConfig: {
              disableDefaultCamera: false,
              facingMode: FACING === 'user' ? 'user' : 'environment',
            },
          },
        });

        post('deepar_ready', {});
        hideOverlay();
        setStatus('');

        window.__setEffect = async (effectId) => {
          try {
            currentEffectId = effectId;
            if (!effectId || effectId === 'none') {
              await deepAR.clearEffect();
              setStatus('');
              post('deepar_effect', { id: 'none' });
              return;
            }
            const e = EFFECTS.find(x => x.id === effectId);
            if (!e) return;
            setStatus('Loading ' + effectId + '...');
            await deepAR.switchEffect(e.url);
            setStatus('');
            post('deepar_effect', { id: effectId });
          } catch (err) {
            post('deepar_error', { message: 'Effect failed: ' + (err && err.message ? err.message : String(err)) });
            setStatus('Failed to load effect');
          }
        };

        window.__setFacing = async (facing) => {
          try {
            if (deepAR && deepAR.setCameraFacingMode) {
              await deepAR.setCameraFacingMode(facing === 'user' ? 'user' : 'environment');
            }
          } catch (e) {}
        };
      } catch (err) {
        const msg = (err && err.message) ? err.message : String(err);
        showOverlay('DeepAR init failed');
        post('deepar_error', { message: msg });
      }
    }

    document.addEventListener('message', handleMsg);
    window.addEventListener('message', handleMsg);
    function handleMsg(ev) {
      try {
        const data = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
        if (!data || !data.type) return;
        if (data.type === 'set_effect' && window.__setEffect) window.__setEffect(data.effectId);
        if (data.type === 'set_facing' && window.__setFacing) window.__setFacing(data.facing);
      } catch (e) {}
    }

    init();
  </script>
</body>
</html>`;
}

function DeepARFilterView({ effectId, facing = 'user', style, onReady, onError }: DeepARFilterViewProps) {
  const webViewRef = useRef<WebView>(null);
  const isReadyRef = useRef<boolean>(false);
  const html = useMemo(() => buildHTML(DEEPAR_LICENSE_KEY, facing), [facing]);

  const sendEffect = useCallback((id: string | null) => {
    const payload = JSON.stringify({ type: 'set_effect', effectId: id ?? 'none' });
    const js = `(function(){ try { window.dispatchEvent(new MessageEvent('message',{data:${JSON.stringify(payload)}})); } catch(e){} })(); true;`;
    webViewRef.current?.injectJavaScript(js);
  }, []);

  useEffect(() => {
    if (isReadyRef.current) {
      sendEffect(effectId);
    }
  }, [effectId, sendEffect]);

  useEffect(() => {
    const payload = JSON.stringify({ type: 'set_facing', facing });
    const js = `(function(){ try { window.dispatchEvent(new MessageEvent('message',{data:${JSON.stringify(payload)}})); } catch(e){} })(); true;`;
    if (isReadyRef.current) webViewRef.current?.injectJavaScript(js);
  }, [facing]);

  const onMessage = useCallback((ev: WebViewMessageEvent) => {
    try {
      const data = JSON.parse(ev.nativeEvent.data) as { type: string; data?: { message?: string; id?: string } };
      console.log('[DeepAR]', data.type, data.data);
      if (data.type === 'deepar_ready') {
        isReadyRef.current = true;
        onReady?.();
        sendEffect(effectId);
      } else if (data.type === 'deepar_error') {
        onError?.(data.data?.message ?? 'Unknown error');
      }
    } catch {}
  }, [effectId, onReady, onError, sendEffect]);

  if (Platform.OS === 'web') {
    return (
      <View style={[styles.container, style]}>
        <iframe
          srcDoc={html}
          allow="camera; microphone; autoplay; fullscreen"
          style={{ border: 'none', width: '100%', height: '100%', background: '#000' }}
          title="DeepAR Filter"
        />
      </View>
    );
  }

  return (
    <View style={[styles.container, style]}>
      <WebView
        ref={webViewRef}
        source={{ html, baseUrl: 'https://deepar.rork.app' }}
        originWhitelist={["*"]}
        javaScriptEnabled
        domStorageEnabled
        mediaPlaybackRequiresUserAction={false}
        allowsInlineMediaPlayback
        mixedContentMode="always"
        onMessage={onMessage}
        style={styles.webview}
        androidLayerType="hardware"
        renderLoading={() => (
          <View style={styles.loading}>
            <ActivityIndicator color="#FF2D55" />
            <Text style={styles.loadingText}>Loading DeepAR...</Text>
          </View>
        )}
        startInLoadingState
        onError={(e) => onError?.(e.nativeEvent.description)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000', overflow: 'hidden' },
  webview: { flex: 1, backgroundColor: '#000' },
  loading: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: '#000', gap: 8 },
  loadingText: { color: '#FFF', fontSize: 12, fontWeight: '600' as const },
});

export default React.memo(DeepARFilterView);
