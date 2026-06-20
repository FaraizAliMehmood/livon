export type Suit = 'spades' | 'hearts' | 'clubs' | 'diamonds';
export type Rank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';
export type HandType = 'Trail' | 'Pure Sequence' | 'Colour' | 'Sequence' | 'Pair' | 'High Card';
export type TeenPattiPlayer = 'A' | 'B' | 'C';

export interface Card {
  suit: Suit;
  rank: Rank;
  value: number;
}

export interface PlayerHand {
  cards: Card[];
  handType: HandType;
  handScore: number;
}

export interface TeenPattiSyncedRound {
  roundId: string;
  roundNumber: number;
  startedAt: number;
  duration: number;
  winner: TeenPattiPlayer;
  players: Record<TeenPattiPlayer, PlayerHand>;
  pots: Record<TeenPattiPlayer, number>;
}

export const TEEN_PATTI_ROUND_DURATION = 30;

const SUIT_ORDER: Record<Suit, number> = { spades: 4, hearts: 3, clubs: 2, diamonds: 1 };

const RANK_VALUES: Record<Rank, number> = {
  A: 14, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7,
  '8': 8, '9': 9, '10': 10, J: 11, Q: 12, K: 13,
};

function createDeck(): Card[] {
  const suits: Suit[] = ['spades', 'hearts', 'clubs', 'diamonds'];
  const ranks: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const deck: Card[] = [];
  for (const suit of suits) {
    for (const rank of ranks) {
      deck.push({ suit, rank, value: RANK_VALUES[rank] });
    }
  }
  return deck;
}

function shuffleDeck(deck: Card[]): Card[] {
  const shuffled = [...deck];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function isTrail(cards: Card[]): boolean {
  return cards[0].value === cards[1].value && cards[1].value === cards[2].value;
}

function isSameColor(cards: Card[]): boolean {
  return cards[0].suit === cards[1].suit && cards[1].suit === cards[2].suit;
}

function isSequence(cards: Card[]): boolean {
  const vals = cards.map(c => c.value).sort((a, b) => a - b);
  if (vals[0] === 2 && vals[1] === 3 && vals[2] === 14) return true;
  return vals[2] - vals[1] === 1 && vals[1] - vals[0] === 1;
}

function isPair(cards: Card[]): boolean {
  return cards[0].value === cards[1].value || cards[1].value === cards[2].value || cards[0].value === cards[2].value;
}

function evaluateHand(cards: Card[]): { handType: HandType; handScore: number } {
  const sorted = [...cards].sort((a, b) => b.value - a.value);
  const highVal = sorted[0].value * 10000 + sorted[1].value * 100 + sorted[2].value;
  const suitBonus = Math.max(...sorted.map(c => SUIT_ORDER[c.suit])) * 0.01;

  if (isTrail(sorted)) return { handType: 'Trail', handScore: 6000000 + highVal + suitBonus };
  if (isSameColor(sorted) && isSequence(sorted)) return { handType: 'Pure Sequence', handScore: 5000000 + highVal + suitBonus };
  if (isSameColor(sorted)) return { handType: 'Colour', handScore: 4000000 + highVal + suitBonus };
  if (isSequence(sorted)) return { handType: 'Sequence', handScore: 3000000 + highVal + suitBonus };
  if (isPair(sorted)) {
    const pairVal = sorted[0].value === sorted[1].value ? sorted[0].value : sorted[1].value;
    return { handType: 'Pair', handScore: 2000000 + pairVal * 10000 + highVal + suitBonus };
  }
  return { handType: 'High Card', handScore: 1000000 + highVal + suitBonus };
}

function dealHands(): Record<TeenPattiPlayer, PlayerHand> {
  const deck = shuffleDeck(createDeck());
  const deal = (start: number): PlayerHand => {
    const cards = [deck[start], deck[start + 1], deck[start + 2]];
    const { handType, handScore } = evaluateHand(cards);
    return { cards, handType, handScore };
  };
  return { A: deal(0), B: deal(3), C: deal(6) };
}

function determineWinner(players: Record<TeenPattiPlayer, PlayerHand>): TeenPattiPlayer {
  const scores: { key: TeenPattiPlayer; score: number }[] = [
    { key: 'A', score: players.A.handScore },
    { key: 'B', score: players.B.handScore },
    { key: 'C', score: players.C.handScore },
  ];
  scores.sort((a, b) => b.score - a.score);
  return scores[0].key;
}

function createInitialPots(): Record<TeenPattiPlayer, number> {
  return {
    A: Math.floor(Math.random() * 50000) + 10000,
    B: Math.floor(Math.random() * 50000) + 10000,
    C: Math.floor(Math.random() * 50000) + 10000,
  };
}

export function createTeenPattiRound(roundNumber: number): TeenPattiSyncedRound {
  const players = dealHands();
  return {
    roundId: `${Date.now()}_${roundNumber}`,
    roundNumber,
    startedAt: Date.now(),
    duration: TEEN_PATTI_ROUND_DURATION,
    winner: determineWinner(players),
    players,
    pots: createInitialPots(),
  };
}

export function getTeenPattiTimeRemaining(syncedRound: TeenPattiSyncedRound): number {
  const elapsedMs = Date.now() - syncedRound.startedAt;
  const remaining = TEEN_PATTI_ROUND_DURATION - Math.floor(elapsedMs / 1000);
  return Math.max(0, remaining);
}

export function getTeenPattiRevealAt(syncedRound: TeenPattiSyncedRound): number {
  return syncedRound.startedAt + TEEN_PATTI_ROUND_DURATION * 1000;
}

export function normalizeTeenPattiRound(round: TeenPattiSyncedRound): TeenPattiSyncedRound {
  return {
    ...round,
    duration: TEEN_PATTI_ROUND_DURATION,
  };
}
