import AsyncStorage from '@react-native-async-storage/async-storage';

const EQUIPPED_THEME_URL_KEY = '@equipped_theme_url';

export async function getEquippedThemeUrl(): Promise<string> {
  const stored = await AsyncStorage.getItem(EQUIPPED_THEME_URL_KEY);
  return stored?.trim() || '';
}

export async function setEquippedThemeUrl(url: string): Promise<void> {
  const trimmed = url.trim();
  if (trimmed) {
    await AsyncStorage.setItem(EQUIPPED_THEME_URL_KEY, trimmed);
    return;
  }
  await AsyncStorage.removeItem(EQUIPPED_THEME_URL_KEY);
}
