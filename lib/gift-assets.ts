import { Image, Platform } from 'react-native';
import type { Gift } from '../types';

export interface BundledGiftAnimation {
  id: string;
  fileName: string;
  uri: string;
}

function resolveBundledAsset(moduleId: number, fileName: string): string {
  if (Platform.OS === 'android') {
    return `file:///android_asset/gifts/${fileName}`;
  }

  const resolved = Image.resolveAssetSource(moduleId);
  if (resolved?.uri) {
    return resolved.uri;
  }

  return '';
}

export const CAT_DRV_SVGA: BundledGiftAnimation = {
  id: 'cat-drv',
  fileName: 'cat-drv.svga',
  uri: resolveBundledAsset(require('../assets/gifts/cat-drv.svga'), 'cat-drv.svga'),
};

export const BUNDLED_GIFT_ANIMATIONS: Record<string, BundledGiftAnimation> = {
  [CAT_DRV_SVGA.id]: CAT_DRV_SVGA,
};

export function getGiftSvgaUrl(gift: Pick<Gift, 'svgaUrl' | 'animationFile'>): string | undefined {
  const fromAnim = gift.animationFile?.url?.trim();
  if (fromAnim) {
    return fromAnim;
  }

  const fromSvga = gift.svgaUrl?.trim();
  if (fromSvga) {
    return fromSvga;
  }

  const fileName = gift.animationFile?.fileName?.toLowerCase() ?? '';
  if (fileName.includes('cat-drv') || fileName.includes('cat drv')) {
    return CAT_DRV_SVGA.uri;
  }

  return undefined;
}

export function getGiftSvgaFileName(gift: Pick<Gift, 'animationFile' | 'svgaUrl'>): string | undefined {
  if (gift.animationFile?.fileName) {
    return gift.animationFile.fileName;
  }

  const url = gift.animationFile?.url ?? gift.svgaUrl ?? '';
  if (url.includes('cat-drv') || url.includes('cat%20drv')) {
    return CAT_DRV_SVGA.fileName;
  }

  return undefined;
}

export function giftHasSvga(gift: Pick<Gift, 'svgaUrl' | 'animationFile'>): boolean {
  return Boolean(getGiftSvgaUrl(gift));
}

export function getGiftSoundUrl(gift: Pick<Gift, 'soundUrl' | 'soundFile'>): string | undefined {
  const fromFile = gift.soundFile?.url?.trim();
  if (fromFile) {
    return fromFile;
  }

  const fromUrl = gift.soundUrl?.trim();
  if (fromUrl) {
    return fromUrl;
  }

  return undefined;
}

export function resolveSvgaPlaybackUrl(
  svgaUrl?: string,
  animationFileName?: string,
): string | undefined {
  return getGiftSvgaUrl({
    svgaUrl,
    animationFile: svgaUrl || animationFileName
      ? {
          format: 'svga',
          url: svgaUrl ?? '',
          fileName: animationFileName,
        }
      : undefined,
  });
}
