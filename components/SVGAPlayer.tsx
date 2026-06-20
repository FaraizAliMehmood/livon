import React, { useCallback, useMemo, useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Platform, Text, ActivityIndicator } from 'react-native';
import { Film } from 'lucide-react-native';
import { resolveSvgaSourceForWebView } from '../lib/resolve-svga-source';

interface SVGAPlayerProps {
  source: string;
  width?: number;
  height?: number;
  loop?: boolean;
  autoPlay?: boolean;
  onFinish?: () => void;
  onError?: (error: string) => void;
  backgroundColor?: string;
  fileName?: string;
  hideErrorDisplay?: boolean;
}

let WebView: React.ComponentType<any> | null = null;
try {
  if (Platform.OS !== 'web') {
    WebView = require('react-native-webview').default;
  }
} catch {
  console.log('[SVGAPlayer] WebView not available');
}

function isRemoteUrl(url: string): boolean {
  return url.startsWith('http://') || url.startsWith('https://');
}

function isLocalAssetUrl(url: string): boolean {
  return url.startsWith('file://') || url.startsWith('content://') || url.startsWith('blob:') || url.startsWith('data:');
}

function hasSvgaHint(url: string, fileName?: string): boolean {
  const source = `${url.split('?')[0]} ${fileName ?? ''}`.toLowerCase();
  return source.includes('.svga') || source.includes('svga') || url.startsWith('data:application/octet-stream') || url.startsWith('data:application/x-svga');
}

function SVGAPlayer({
  source,
  width = 300,
  height = 300,
  loop = false,
  autoPlay = true,
  onFinish,
  onError,
  backgroundColor = 'transparent',
  fileName,
  hideErrorDisplay = false,
}: SVGAPlayerProps) {
  const [status, setStatus] = useState<'loading' | 'playing' | 'error' | 'invalid'>('loading');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [bridgedSource, setBridgedSource] = useState<string>('');
  const [isResolvingSource, setIsResolvingSource] = useState<boolean>(true);
  const onFinishRef = useRef(onFinish);
  const onErrorRef = useRef(onError);
  const mountedRef = useRef(true);

  onFinishRef.current = onFinish;
  onErrorRef.current = onError;

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function resolveSource() {
      setIsResolvingSource(true);
      setBridgedSource('');

      if (!source?.trim()) {
        if (!cancelled) {
          setBridgedSource('');
          setIsResolvingSource(false);
        }
        return;
      }

      try {
        const resolved = await resolveSvgaSourceForWebView(source, fileName);
        if (!cancelled) {
          setBridgedSource(resolved);
        }
      } catch (err) {
        console.log('[SVGAPlayer] Failed to resolve source:', err);
        if (!cancelled) {
          setBridgedSource(source.trim());
        }
      } finally {
        if (!cancelled) {
          setIsResolvingSource(false);
        }
      }
    }

    void resolveSource();
    return () => { cancelled = true; };
  }, [source, fileName]);

  const effectiveSource = useMemo(() => {
    if (!bridgedSource) return '';
    const trimmed = bridgedSource.trim();
    if (!trimmed || trimmed === 'undefined' || trimmed === 'null') return '';
    if (trimmed.includes('example.com')) return '';
    if (!isRemoteUrl(trimmed) && !isLocalAssetUrl(trimmed)) {
      console.log('[SVGAPlayer] Unsupported source rejected:', trimmed.substring(0, 80));
      return '';
    }
    return trimmed;
  }, [bridgedSource]);

  useEffect(() => {
    if (isResolvingSource) {
      return;
    }

    if (!effectiveSource) {
      setStatus('invalid');
      setErrorMsg('Invalid source URL');
      const timer = setTimeout(() => {
        if (mountedRef.current) {
          onErrorRef.current?.('Invalid or missing SVGA source URL');
        }
      }, 50);
      return () => clearTimeout(timer);
    } else {
      setStatus('loading');
      setErrorMsg('');
    }
  }, [effectiveSource, isResolvingSource]);

  const htmlContent = useMemo(() => {
    if (!effectiveSource) return '';
    const loopCount = loop ? 0 : 1;
    const isWeb = Platform.OS === 'web';
    const postMsg = isWeb
      ? `window.parent.postMessage(JSON.stringify(msg), '*');`
      : `window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(msg));`;

    const escapedSource = effectiveSource.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '\\"');
    const sourceLooksSvga = hasSvgaHint(effectiveSource, fileName);

    return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:100%;height:100%;overflow:hidden;background:${backgroundColor}}
#svga-canvas{width:100%;height:100%;display:block}
.msg{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);font-family:-apple-system,sans-serif;font-size:11px;text-align:center;padding:8px}
.loading{color:rgba(255,255,255,0.4)}
.error{color:#FF3B30;display:none}
</style>
</head>
<body>
<div id="ld" class="msg loading">Loading...</div>
<div id="err" class="msg error"></div>
<canvas id="svga-canvas"></canvas>
<script>
var _done=false,ldEl=document.getElementById('ld'),errEl=document.getElementById('err'),cvs=document.getElementById('svga-canvas');
function send(m){try{${postMsg}}catch(e){}}
function err(m){ldEl.style.display='none';errEl.style.display='block';errEl.textContent=m;send({type:'error',message:m})}

function loadJS(u){return new Promise(function(ok,no){var s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=no;document.head.appendChild(s)})}

var CDNS=[
'https://cdn.jsdelivr.net/npm/svgaplayerweb@2.3.2/build/svga.min.js',
'https://unpkg.com/svgaplayerweb@2.3.2/build/svga.min.js',
'https://cdnjs.cloudflare.com/ajax/libs/svgaplayerweb/2.3.2/svga.min.js'
];

function play(player,vi){
  try{
    if(!vi||!vi.videoSize){err('Invalid SVGA data');return}
    ldEl.style.display='none';
    send({type:'status',message:'Playing'});
    player.setVideoItem(vi);
    player.loops=${loopCount};
    player.clearsAfterStop=false;
    player.onFinished(function(){if(!_done){_done=true;send({type:'finished'})}});
    ${autoPlay?'player.startAnimation();':''}
  }catch(e){err('Play error: '+e)}
}

function loadDirect(player,parser,url){
  return new Promise(function(ok,no){
    send({type:'status',message:'Loading SVGA...'});
    try{parser.load(url,function(vi){ok(vi)},function(e){no(e)})}catch(e){no(e)}
  });
}

function loadFetch(parser,url){
  return new Promise(function(ok,no){
    send({type:'status',message:'Fetching SVGA...'});
    var ctrl=new AbortController();
    var to=setTimeout(function(){ctrl.abort()},20000);
    fetch(url,{signal:ctrl.signal})
    .then(function(r){clearTimeout(to);if(!r.ok)throw new Error('HTTP '+r.status);return r.arrayBuffer()})
    .then(function(buf){
      if(!buf||buf.byteLength<10){no(new Error('Empty'));return}
      send({type:'status',message:'Parsing...'});
      var hdr='';try{hdr=new TextDecoder().decode(new Uint8Array(buf.slice(0,50)))}catch(e){}
      if((hdr.charAt(0)==='<'||hdr.charAt(0)==='{'||hdr.substring(0,2)==='<!') && !${sourceLooksSvga}){no(new Error('Not SVGA binary'));return}
      if(parser.loadData){
        parser.loadData(buf,function(vi){ok(vi)},function(e){no(e)});
      }else{
        var b=new Blob([buf],{type:'application/octet-stream'});
        var bu=URL.createObjectURL(b);
        parser.load(bu,function(vi){URL.revokeObjectURL(bu);ok(vi)},function(e){URL.revokeObjectURL(bu);no(e)});
      }
    }).catch(function(e){clearTimeout(to);no(e)});
  });
}

function init(){
  try{
    if(typeof SVGA==='undefined'){err('SVGA lib failed');return}
    var url='${escapedSource}';
    if(!url||url.length<5){err('Invalid source');return}
    var player=new SVGA.Player(cvs);
    var parser=new SVGA.Parser();

    function loadDataUri(dataUrl){
      return new Promise(function(ok,no){
        try{
          var b64=(dataUrl.split(',')[1]||'').replace(/\\s/g,'');
          var raw=atob(b64);
          var buf=new ArrayBuffer(raw.length);
          var view=new Uint8Array(buf);
          for(var i=0;i<raw.length;i++){view[i]=raw.charCodeAt(i)}
          if(parser.loadData){
            parser.loadData(buf,function(vi){ok(vi)},function(e){no(e)});
          }else{
            var b=new Blob([buf],{type:'application/octet-stream'});
            var bu=URL.createObjectURL(b);
            parser.load(bu,function(vi){URL.revokeObjectURL(bu);ok(vi)},function(e){URL.revokeObjectURL(bu);no(e)});
          }
        }catch(e){no(e)}
      });
    }

    var loadPromise=url.indexOf('data:')===0
      ? loadDataUri(url)
      : loadDirect(player,parser,url).catch(function(e1){
          console.log('Direct load failed:',e1);
          return loadFetch(parser,url);
        });

    loadPromise
    .then(function(vi){play(player,vi)})
    .catch(function(e2){
      var m=e2&&e2.message?e2.message:String(e2);
      if(m==='[object ProgressEvent]'||m==='[object Event]')m='Network error loading SVGA';
      err('Load failed: '+m);
    });

    setTimeout(function(){if(ldEl&&ldEl.style.display!=='none')err('Timeout')},25000);
  }catch(e){err('Init error: '+e)}
}

(function(){
  var i=0;
  function trycdn(){
    if(i>=CDNS.length){err('CDN load failed');return}
    loadJS(CDNS[i]).then(function(){
      send({type:'status',message:'SVGA lib loaded'});
      init();
    }).catch(function(){i++;trycdn()});
  }
  trycdn();
  setTimeout(function(){if(ldEl&&ldEl.style.display!=='none')err('Global timeout')},30000);
})();
</script>
</body>
</html>`;
  }, [effectiveSource, loop, autoPlay, backgroundColor, fileName]);

  const handleMessage = useCallback((event: any) => {
    try {
      const raw = event.nativeEvent?.data ?? event?.data;
      if (!raw || typeof raw !== 'string') return;
      const data = JSON.parse(raw);
      if (data.type === 'finished') {
        console.log('[SVGAPlayer] Animation finished');
        if (mountedRef.current) {
          setStatus('playing');
          onFinishRef.current?.();
        }
      } else if (data.type === 'error') {
        console.log('[SVGAPlayer] Error:', data.message);
        if (mountedRef.current) {
          setStatus('error');
          setErrorMsg(data.message);
          onErrorRef.current?.(data.message);
        }
      } else if (data.type === 'status') {
        console.log('[SVGAPlayer] Status:', data.message);
        if (data.message === 'Playing' && mountedRef.current) {
          setStatus('playing');
        }
      }
    } catch (e) {
      console.log('[SVGAPlayer] Parse error:', e);
    }
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const handler = (event: MessageEvent) => {
      try {
        if (!event.data || typeof event.data !== 'string') return;
        const data = JSON.parse(event.data);
        if (data.type === 'finished') {
          console.log('[SVGAPlayer] Web finished');
          if (mountedRef.current) onFinishRef.current?.();
        } else if (data.type === 'error') {
          console.log('[SVGAPlayer] Web error:', data.message);
          if (mountedRef.current) {
            setStatus('error');
            setErrorMsg(data.message);
            onErrorRef.current?.(data.message);
          }
        } else if (data.type === 'status') {
          console.log('[SVGAPlayer] Web status:', data.message);
          if (data.message === 'Playing' && mountedRef.current) {
            setStatus('playing');
          }
        }
      } catch {}
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, []);

  if (isResolvingSource) {
    return (
      <View style={[styles.fallback, { width, height, backgroundColor }]}>
        <ActivityIndicator size="small" color="rgba(255,255,255,0.5)" />
      </View>
    );
  }

  if (!effectiveSource) {
    return (
      <View style={[styles.fallback, { width, height, backgroundColor }]}>
        <Film size={28} color="rgba(255,255,255,0.3)" />
        <Text style={styles.fallbackText}>Animation unavailable</Text>
      </View>
    );
  }

  if (status === 'error' && hideErrorDisplay) {
    return <View style={[styles.container, { width, height }]} />;
  }

  if (status === 'invalid') {
    return (
      <View style={[styles.fallback, { width, height, backgroundColor }]}>
        <Film size={28} color="rgba(255,255,255,0.3)" />
        <Text style={styles.fallbackText}>{errorMsg || 'No source'}</Text>
      </View>
    );
  }

  if (!htmlContent) {
    return (
      <View style={[styles.fallback, { width, height, backgroundColor }]}>
        <Film size={28} color="rgba(255,255,255,0.3)" />
        <Text style={styles.fallbackText}>Preparing...</Text>
      </View>
    );
  }

  if (Platform.OS === 'web') {
    return (
      <View style={[styles.container, { width, height }]}>
        <iframe
          srcDoc={htmlContent}
          style={{
            width: '100%',
            height: '100%',
            border: 'none',
            backgroundColor: backgroundColor,
          } as any}
          sandbox="allow-scripts allow-same-origin"
          title="SVGA Player"
        />
      </View>
    );
  }

  if (!WebView) {
    return (
      <View style={[styles.fallback, { width, height, backgroundColor }]}>
        <Film size={28} color="rgba(255,255,255,0.3)" />
        <Text style={styles.fallbackText}>WebView unavailable</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { width, height }]}>
      <WebView
        source={{ html: htmlContent, baseUrl: 'about:blank' }}
        style={[styles.webview, { backgroundColor }]}
        scrollEnabled={false}
        bounces={false}
        javaScriptEnabled
        domStorageEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        onMessage={handleMessage}
        originWhitelist={['*']}
        mixedContentMode="always"
        allowFileAccess
        allowUniversalAccessFromFileURLs
        startInLoadingState={false}
        cacheEnabled
      />
    </View>
  );
}

export default React.memo(SVGAPlayer);

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    gap: 6,
  },
  fallbackText: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 10,
    fontWeight: '500' as const,
    textAlign: 'center' as const,
  },
});
