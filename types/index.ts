export interface User {
  id: string;
  name: string;
  avatar: string;
  level: number;
  gender: 'male' | 'female';
  isVip: boolean;
  vipLevel?: number;
  coins: number;
  diamonds: number;
  followers: number;
  following: number;
  friends: number;
  visitors: number;
  bio: string;
  frameUrl?: string;
  entryEffect?: string;
  themeUrl?: string;
  isAgency?: boolean;
  agencyName?: string;
  specialId?: string;
}

export interface LiveStream {
  id: string;
  host: User;
  title: string;
  thumbnail: string;
  viewerCount: number;
  isLive: boolean;
  category: string;
  tags: string[];
  isPK: boolean;
  country?: string;
  giftScore?: number;
}

export interface PartyRoom {
  id: string;
  name: string;
  host: User;
  coverImage: string;
  memberCount: number;
  maxSeats: number;
  type: 'audio' | 'video';
  isPrivate: boolean;
  category: string;
  seats: Seat[];
  members?: User[];
  backgroundTheme?: string;
  welcomeMessage?: string;
}

export interface Seat {
  index: number;
  user: User | null;
  isMuted: boolean;
  isSpeaking: boolean;
  isLocked?: boolean;
}

export type AnimationFormat = 'svga' | 'vap' | 'dual_channel' | 'webp' | 'apng' | 'gif';

export interface AnimationFile {
  format: AnimationFormat;
  url: string;
  fileName?: string;
  fileSize?: number;
  duration?: number;
  compressed?: boolean;
}

export interface SoundFile {
  data: string;
  fileName: string;
  fileSize?: number;
  duration?: number;
  format: 'mp3' | 'wav' | 'ogg' | 'aac';
}

export interface Gift {
  id: string;
  name: string;
  icon: string;
  pngUrl?: string;
  price: number;
  category: 'popular' | 'luxury' | 'romantic' | 'funny';
  isAnimated: boolean;
  animationFile?: AnimationFile;
  soundFile?: SoundFile;
  svgaUrl?: string;
  soundUrl?: string;
  soundDuration?: number;
}

export interface Message {
  id: string;
  user: User;
  lastMessage: string;
  timestamp: string;
  unreadCount: number;
  isOnline: boolean;
}

export interface RankItem {
  rank: number;
  user: User;
  score: number;
  change: 'up' | 'down' | 'same';
}

export interface WalletTransaction {
  id: string;
  type: 'topup' | 'gift_sent' | 'gift_received' | 'vip_purchase' | 'withdrawal';
  amount: number;
  description: string;
  timestamp: string;
  status?: 'completed' | 'pending' | 'failed';
}

export interface TopUpPackage {
  id: string;
  coins: number;
  price: number;
  bonus: number;
  isPopular: boolean;
}

export interface ChatMessage {
  id: string;
  userId: string;
  userName: string;
  userLevel: number;
  text: string;
  type: 'message' | 'join' | 'gift' | 'system';
  giftName?: string;
  giftCount?: number;
  timestamp: number;
}

export interface VipPackage {
  id: string;
  name: string;
  level: number;
  price: number;
  duration: string;
  perks: string[];
  frameUrl?: string;
  entryEffect?: string;
  color: string;
  isSuperVip?: boolean;
  dailyCoins?: number;
  includedFrameId?: string;
  includedEntryEffectId?: string;
}

export interface PKBattle {
  id: string;
  hostA: User;
  hostB: User;
  scoreA: number;
  scoreB: number;
  timeRemaining: number;
  status: 'waiting' | 'active' | 'finished';
  winStreakA: number;
  winStreakB: number;
  coinsBet: number;
  pointsForWin: number;
}

export interface PKPointsProfile {
  totalPoints: number;
  totalWins: number;
  totalLosses: number;
  totalDraws: number;
  currentStreak: number;
  bestStreak: number;
  earningsFromPoints: number;
  tier: PKTier;
  nextTierPoints: number;
  bonusMultiplier: number;
  recentMatches: PKMatchResult[];
}

export interface PKMatchResult {
  id: string;
  opponentName: string;
  opponentAvatar: string;
  result: 'win' | 'loss' | 'draw';
  pointsEarned: number;
  bonusEarned: number;
  coinsWagered: number;
  timestamp: number;
}

export type PKTier = 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'legend';

export interface PKRewardTier {
  tier: PKTier;
  label: string;
  minPoints: number;
  bonusMultiplier: number;
  awardBonus: number;
  color: string;
  icon: string;
}

export interface ProfileMenuItem {
  id: string;
  label: string;
  icon: string;
  color: string;
  route?: string;
}

export interface AgentDownline {
  id: string;
  user: User;
  level: number;
  totalPurchases: number;
  commission: number;
  joinDate: string;
  isActive: boolean;
  downlineCount: number;
}

export interface AgentStats {
  totalEarnings: number;
  monthlyEarnings: number;
  weeklyEarnings: number;
  totalDownlines: number;
  activeDownlines: number;
  levelBreakdown: { level: number; count: number; earnings: number }[];
  referralCode: string;
  agentTier: 'bronze' | 'silver' | 'gold' | 'diamond';
}

export interface GiftStats {
  weekSent: number;
  weekReceived: number;
  monthSent: number;
  monthReceived: number;
  topGiftsSent: { gift: Gift; count: number }[];
  topGiftsReceived: { gift: Gift; count: number }[];
  weeklyHistory: { day: string; sent: number; received: number }[];
}

export interface LevelUpEvent {
  userId: string;
  userName: string;
  userAvatar: string;
  oldLevel: number;
  newLevel: number;
  timestamp: number;
}

export interface GlobalGiftHeadline {
  id: string;
  senderName: string;
  senderAvatar: string;
  senderLevel: number;
  receiverName: string;
  receiverAvatar: string;
  giftName: string;
  giftIcon: string;
  giftPrice: number;
  giftCount: number;
  roomName: string;
  timestamp: number;
}

export interface MuteRecord {
  userId: string;
  mutedBy: string;
  mutedByRole: 'host' | 'admin' | 'user';
  duration: number;
  unit: 'minutes' | 'hours' | 'days';
  timestamp: number;
  expiresAt: number;
}

export interface KickRecord {
  userId: string;
  kickedBy: string;
  timestamp: number;
}

export interface BlacklistRecord {
  userId: string;
  userName: string;
  userAvatar: string;
  blacklistedBy: string;
  timestamp: number;
}

export interface AdminRecord {
  userId: string;
  userName: string;
  userAvatar: string;
  assignedBy: string;
  timestamp: number;
}

export type ModerationAction = 'mute' | 'kick' | 'blacklist' | 'make_admin' | 'remove_admin' | 'make_host';

export interface CashbackBag {
  id: string;
  type: 'global' | 'local';
  senderName: string;
  senderAvatar: string;
  senderLevel: number;
  senderId: string;
  roomName: string;
  roomId: string;
  totalCoins: number;
  status: 'waiting' | 'opening' | 'opened';
  timeRemaining: number;
  participants: CashbackParticipant[];
  createdAt: number;
}

export interface CashbackParticipant {
  userId: string;
  userName: string;
  userAvatar: string;
  coinsReceived: number;
}

export interface CashbackGift {
  id: string;
  name: string;
  icon: string;
  price: number;
  type: 'global' | 'local';
  coinPool: number;
}

export type ItemDuration = '3days' | '7days' | '30days';

export interface DurationOption {
  key: ItemDuration;
  label: string;
  days: number;
  multiplier: number;
}

export interface AvatarFrame {
  id: string;
  name: string;
  preview: string;
  price: number;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  colors: readonly [string, string];
  isAnimated: boolean;
  requiredVipLevel: number;
  isOwned: boolean;
  isEquipped: boolean;
  purchasedDuration?: ItemDuration;
  expiresAt?: number;
  durationDays?: number;
  animationFile?: AnimationFile;
  soundFile?: SoundFile;
}

export interface EntryEffect {
  id: string;
  name: string;
  preview: string;
  price: number;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  colors: readonly [string, string];
  description: string;
  isAnimated: boolean;
  requiredVipLevel: number;
  isOwned: boolean;
  isEquipped: boolean;
  purchasedDuration?: ItemDuration;
  expiresAt?: number;
  durationDays?: number;
  animationFile?: AnimationFile;
  soundFile?: SoundFile;
}

export type SportType = string;
export type MatchStatus = 'upcoming' | 'live' | 'finished';
export type BetOutcome = 'home' | 'draw' | 'away';
export type BetStatus = 'pending' | 'won' | 'lost';

export interface AdminSport {
  id: string;
  name: string;
  icon: string;
  enabled: boolean;
}

export interface AdminTeam {
  id: string;
  name: string;
  shortName: string;
  logoUrl: string;
  color: string;
  sportId: string;
}

export interface SportTeam {
  name: string;
  shortName: string;
  logo: string;
  color: string;
}

export interface MatchOdds {
  home: number;
  draw: number;
  away: number;
}

export interface SportMatch {
  id: string;
  sport: SportType;
  league: string;
  leagueIcon: string;
  teamA: SportTeam;
  teamB: SportTeam;
  scoreA?: number;
  scoreB?: number;
  odds: MatchOdds;
  status: MatchStatus;
  startTime: string;
  startTimestamp?: number;
  isFeatured: boolean;
}

export interface AdminMatch {
  id: string;
  sportId: string;
  league: string;
  leagueIcon: string;
  teamAId: string;
  teamBId: string;
  scoreA?: number;
  scoreB?: number;
  oddsHome: string;
  oddsDraw: string;
  oddsAway: string;
  status: MatchStatus;
  startTimestamp: number;
  isFeatured: boolean;
}

export interface PlacedBet {
  id: string;
  matchId: string;
  match: SportMatch;
  outcome: BetOutcome;
  amount: number;
  potentialWin: number;
  status: BetStatus;
  placedAt: number;
}

export interface PrivateMessage {
  id: string;
  senderId: string;
  receiverId: string;
  text: string;
  timestamp: number;
  isRead: boolean;
  type: 'text' | 'gift' | 'image' | 'system' | 'broadcast';
  giftIcon?: string;
  giftName?: string;
  broadcast?: SharedBroadcast;
  imageUrl?: string;
  imageLevel?: 'normal' | 'blur' | 'burn';
  imageViewed?: boolean;
}

export interface SharedBroadcast {
  id: string;
  type: 'video' | 'audio';
  title: string;
  hostName: string;
  hostAvatar: string;
  thumbnail: string;
  viewerCount: number;
  isLive: boolean;
  roomId: string;
}

export interface PMConversation {
  id: string;
  user: User;
  lastMessage: string;
  lastMessageTime: number;
  unreadCount: number;
  isOnline: boolean;
  isFriend: boolean;
  messages: PrivateMessage[];
}

export interface FriendRequest {
  id: string;
  user: User;
  timestamp: number;
  status: 'pending' | 'accepted' | 'rejected';
}

export type StatusType = 'video' | 'photo' | 'text';

export interface StatusPost {
  id: string;
  user: User;
  type: StatusType;
  mediaUrl?: string;
  thumbnailUrl?: string;
  text?: string;
  caption?: string;
  likes: number;
  comments: number;
  shares: number;
  views: number;
  coinsEarned: number;
  isLiked: boolean;
  isShared: boolean;
  createdAt: number;
  duration?: number;
}

export interface StatusComment {
  id: string;
  user: User;
  text: string;
  createdAt: number;
}

export interface StatusStory {
  id: string;
  user: User;
  posts: StatusPost[];
  hasUnviewed: boolean;
  lastUpdated: number;
}

export interface BroadcastTheme {
  id: string;
  name: string;
  preview: string;
  imageUrl?: string;
  price: number;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  colors: readonly [string, string];
  gradientColors: readonly [string, string, string];
  description: string;
  requiredVipLevel: number;
  isOwned: boolean;
  isEquipped: boolean;
  purchasedDuration?: ItemDuration;
  expiresAt?: number;
}

export type EmojiFormat = 'svga' | 'gif' | 'webp' | 'vap';

export interface EmojiSticker {
  id: string;
  name: string;
  preview: string;
  animationFile?: AnimationFile;
  format: EmojiFormat;
  setId: string;
  order: number;
}

export interface EmojiSet {
  id: string;
  name: string;
  icon: string;
  emojis: EmojiSticker[];
  isEnabled: boolean;
  order: number;
  createdAt: number;
}

export interface Agency {
  id: string;
  name: string;
  logo: string;
  ownerName: string;
  ownerAvatar: string;
  memberCount: number;
  maxMembers: number;
  description: string;
  benefits: string[];
  tier: 'bronze' | 'silver' | 'gold' | 'diamond';
  commissionRate: number;
  isOpen: boolean;
  code: string;
  rating: number;
  totalEarnings: number;
}

export type AgencyJoinStatus = 'none' | 'pending' | 'member';

export interface AgencyMemberRecord {
  id: string;
  user: User;
  joinedAt: number;
  diamondsEarned: number;
  commissionPaid: number;
  isActive: boolean;
  lastActiveAt: number;
}

export interface AgencyMonthlyRecord {
  month: string;
  year: number;
  totalDiamonds: number;
  totalCommission: number;
  newMembers: number;
  activeMembers: number;
  topEarner: { name: string; avatar: string; diamonds: number };
  memberRecords: AgencyMemberRecord[];
}

export interface AgencyHistoryData {
  agencyId: string;
  agencyName: string;
  totalDiamondsAllTime: number;
  totalMembersAllTime: number;
  currentMembers: number;
  monthlyRecords: AgencyMonthlyRecord[];
}

export interface ScheduledLive {
  id: string;
  title: string;
  description: string;
  scheduledDate: number;
  startTime: string;
  endTime: string;
  validDays: number;
  mode: 'video' | 'audio' | 'pk';
  status: 'upcoming' | 'live' | 'completed' | 'expired';
  reminders: number;
  coverImage?: string;
  tags: string[];
  createdAt: number;
}

export interface PKChallengeBanner {
  id: string;
  title: string;
  description: string;
  bannerImage: string;
  playerA: { name: string; avatar: string; level: number };
  playerB: { name: string; avatar: string; level: number };
  scheduledDate: number;
  startTime: string;
  endTime: string;
  prizePool: number;
  status: 'upcoming' | 'live' | 'completed' | 'cancelled';
  matchType: 'solo' | 'team' | 'tournament';
  entryFee: number;
  maxViewers: number;
  tags: string[];
  createdAt: number;
  isActive: boolean;
}

export type LotteryStatus = 'waiting' | 'drawing' | 'finished';

export interface LotteryRound {
  id: string;
  roundNumber: number;
  drawnNumbers: number[];
  status: LotteryStatus;
  totalPool: number;
  winners: LotteryWinner[];
  drawTime: number;
  nextDrawIn: number;
}

export interface LotteryTicket {
  id: string;
  roundId: string;
  numbers: number[];
  betAmount: number;
  isAutoSelect: boolean;
  matchedCount: number;
  winAmount: number;
  status: 'active' | 'won' | 'lost';
  placedAt: number;
}

export interface LotteryWinner {
  userId: string;
  userName: string;
  userAvatar: string;
  matchedCount: number;
  winAmount: number;
  numbers: number[];
}
