import AsyncStorage from '@react-native-async-storage/async-storage';

export interface TeenPattiHistoryEntry {
  round: number;
  winner: 'A' | 'B' | 'C';
  bets: { A: number; B: number; C: number };
  totalBet: number;
  coinsWon: number;
  netCoins: number;
  playedAt: number;
  roundId?: string;
}

export interface StoredTeenPattiHistory {
  roundCount: number;
  entries: TeenPattiHistoryEntry[];
}

const HISTORY_KEY_PREFIX = '@livon_teen_patti_history:';
const MAX_ENTRIES = 50;

function historyKey(userId: string): string {
  return `${HISTORY_KEY_PREFIX}${userId}`;
}

export async function loadTeenPattiHistory(userId: string): Promise<StoredTeenPattiHistory | null> {
  if (!userId) return null;
  try {
    const raw = await AsyncStorage.getItem(historyKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredTeenPattiHistory;
    if (!parsed?.entries || !Array.isArray(parsed.entries)) return null;
    return {
      roundCount: Number(parsed.roundCount) || parsed.entries.length,
      entries: parsed.entries.slice(0, MAX_ENTRIES),
    };
  } catch {
    return null;
  }
}

export async function saveTeenPattiHistory(
  userId: string,
  roundCount: number,
  entries: TeenPattiHistoryEntry[],
): Promise<void> {
  if (!userId) return;
  const payload: StoredTeenPattiHistory = {
    roundCount,
    entries: entries.slice(0, MAX_ENTRIES),
  };
  try {
    await AsyncStorage.setItem(historyKey(userId), JSON.stringify(payload));
  } catch (err) {
    console.log('[TeenPattiHistory] Failed to save:', err);
  }
}
