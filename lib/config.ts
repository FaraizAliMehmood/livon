const PRODUCTION_API_BASE_URL = 'http://169.40.15.53:4000';  //'http://192.168.100.231:4000'

function resolveApiBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
  if (fromEnv) {
    return fromEnv.replace(/\/$/, '');
  }
  return PRODUCTION_API_BASE_URL;
}

export const API_BASE_URL = resolveApiBaseUrl();

/** Turn relative upload paths into absolute URLs for Image components. */
export function resolveMediaUrl(url?: string | null): string {
  const trimmed = url?.trim() ?? '';
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('file://')) {
    return trimmed;
  }
  if (trimmed.startsWith('/')) {
    return `${API_BASE_URL}${trimmed}`;
  }
  return `${API_BASE_URL}/${trimmed}`;
}
export const EMOJIS_API_URL = `${API_BASE_URL}/api/emojis`;
export const PM_COST_NON_FRIEND = 10;
export const PM_IMAGE_COST = 10;
export const ZEGO_APP_ID = '643050362';
export const ZEGO_APP_SIGN = 'a25349d6d7f587b0b823d5377ac5b7a3bbd0e19401a49c13e4b7a2c908e68743';
export const ZEGO_SERVER_URL = 'wss://webliveroom643050362-api.coolzcloud.com/ws';
// Stripe publishable key (safe to ship in the app). Replace with your live key for production.
export const STRIPE_PUBLISHABLE_KEY = 'pk_test_51Naf9tCeIkO2pYQepRLJDVGgtJ7LOd4jvMhjLrWY3QzjN7VlykvaYnb8ANEgnY0evHLgoWxJLB1afBlVWgLvOcDY001bzmqJEn';
