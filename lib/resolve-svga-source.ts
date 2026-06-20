import { Image, NativeModules, Platform } from 'react-native';

const dataUriCache = new Map<string, string>();

const BUNDLED_SVGA_FILES: Record<string, number> = {
  'cat-drv.svga': require('../assets/gifts/cat-drv.svga'),
};

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;

  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    for (let j = 0; j < chunk.length; j += 1) {
      binary += String.fromCharCode(chunk[j]);
    }
  }

  if (typeof globalThis.btoa === 'function') {
    return globalThis.btoa(binary);
  }

  throw new Error('Base64 encoder unavailable');
}

function getDevServerOrigin(): string | null {
  const scriptURL: unknown = NativeModules.SourceCode?.scriptURL;
  if (typeof scriptURL !== 'string') {
    return null;
  }

  const match = scriptURL.match(/^(https?:\/\/[^/]+)/);
  return match?.[1] ?? null;
}

function patchDevServerUri(uri: string): string {
  if (!uri.includes('localhost') && !uri.includes('127.0.0.1')) {
    return uri;
  }

  const origin = getDevServerOrigin();
  if (!origin) {
    return uri;
  }

  return uri.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/, origin);
}

function buildCandidateUris(source: string, fileName?: string): string[] {
  const candidates = new Set<string>();
  const trimmed = source.trim();

  if (trimmed) {
    candidates.add(trimmed);
    candidates.add(patchDevServerUri(trimmed));
  }

  if (Platform.OS === 'android' && fileName) {
    candidates.add(`file:///android_asset/gifts/${fileName}`);
  }

  if (fileName && BUNDLED_SVGA_FILES[fileName]) {
    const resolved = Image.resolveAssetSource(BUNDLED_SVGA_FILES[fileName]);
    if (resolved?.uri) {
      candidates.add(resolved.uri);
      candidates.add(patchDevServerUri(resolved.uri));
    }
  }

  return [...candidates];
}

async function fetchAsDataUri(uri: string): Promise<string | null> {
  const response = await fetch(uri);
  if (!response.ok) {
    return null;
  }

  const buffer = await response.arrayBuffer();
  if (buffer.byteLength < 10) {
    return null;
  }

  return `data:application/octet-stream;base64,${arrayBufferToBase64(buffer)}`;
}

async function loadBundledByFileName(fileName: string): Promise<string | null> {
  if (!BUNDLED_SVGA_FILES[fileName]) {
    return null;
  }

  for (const uri of buildCandidateUris('', fileName)) {
    try {
      const dataUri = await fetchAsDataUri(uri);
      if (dataUri) {
        return dataUri;
      }
    } catch (err) {
      console.log('[SVGA] Bundled load failed from', uri, err);
    }
  }

  return null;
}

function isBundledFileName(fileName?: string): boolean {
  return Boolean(fileName && BUNDLED_SVGA_FILES[fileName]);
}

export async function resolveSvgaSourceForWebView(
  source: string,
  fileName?: string,
): Promise<string> {
  const trimmed = source.trim();
  if (!trimmed && !fileName) {
    return '';
  }

  if (trimmed.startsWith('data:')) {
    return trimmed;
  }

  const cacheKey = `${trimmed}|${fileName ?? ''}`;
  const cached = dataUriCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  if (fileName && isBundledFileName(fileName)) {
    const bundled = await loadBundledByFileName(fileName);
    if (bundled) {
      dataUriCache.set(cacheKey, bundled);
      return bundled;
    }
  }

  const isRemoteUrl = trimmed.startsWith('https://') || trimmed.startsWith('http://');
  if (isRemoteUrl && !trimmed.includes('localhost') && !trimmed.includes('127.0.0.1')) {
    try {
      const dataUri = await fetchAsDataUri(trimmed);
      if (dataUri) {
        dataUriCache.set(cacheKey, dataUri);
        return dataUri;
      }
    } catch (err) {
      console.log('[SVGA] Failed to prefetch remote URL', trimmed, err);
    }
  }

  const needsBridge = trimmed.startsWith('file://')
    || trimmed.startsWith('http://')
    || trimmed.includes('localhost')
    || trimmed.includes('127.0.0.1')
    || trimmed.includes('10.0.2.2');

  if (needsBridge && trimmed) {
    for (const uri of buildCandidateUris(trimmed, fileName)) {
      try {
        const dataUri = await fetchAsDataUri(uri);
        if (dataUri) {
          dataUriCache.set(cacheKey, dataUri);
          return dataUri;
        }
      } catch (err) {
        console.log('[SVGA] Failed to load from', uri, err);
      }
    }
  }

  if (isRemoteUrl && trimmed) {
    dataUriCache.set(cacheKey, trimmed);
    return trimmed;
  }

  return '';
}

export function isKnownBundledSvga(fileName?: string): boolean {
  return isBundledFileName(fileName);
}
