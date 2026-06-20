import { getAuthToken } from './trpc';
import { API_BASE_URL, EMOJIS_API_URL, resolveMediaUrl } from '../lib/config';
import type { PMConversation, PrivateMessage, StatusComment, StatusPost, StatusStory, StatusType, User, PartyRoom, Seat, Gift, EmojiSticker, EmojiSet, AvatarFrame, EntryEffect, BroadcastTheme } from '../types';

export { PM_COST_NON_FRIEND, PM_IMAGE_COST } from '../lib/config';

export interface ApiOwnedEntry {
  entryId: string;
  expiresAt: string | null;
  purchasedAt?: string | null;
}

export interface ApiUser {
  id: string;
  name: string;
  avatar: string;
  gender: 'male' | 'female';
  level: number;
  isVip: boolean;
  vipLevel: number;
  coins: number;
  diamonds: number;
  followers: number;
  following: number;
  friends: number;
  visitors: number;
  bio: string;
  email?: string;
  specialId?: string;
  frameUrl?: string;
  equippedFrameId?: string | null;
  entryEffect?: string;
  entryEffectUrl?: string;
  equippedEntryId?: string | null;
  ownedEntries?: ApiOwnedEntry[];
  themeUrl?: string;
  equippedThemeId?: string | null;
}

export interface MeResponse {
  user: ApiUser;
}

export interface SignupResponse {
  token: string;
  user: ApiUser;
}

export interface SignupInput {
  email: string;
  password: string;
  name: string;
  gender: 'male' | 'female';
  avatarUri?: string | null;
  deviceToken?: string;
}

export interface LoginInput {
  email: string;
  password: string;
  deviceToken?: string;
}

export type LoginResponse = SignupResponse;

export async function updateDeviceToken(deviceToken: string): Promise<void> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/users/device-token`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ deviceToken }),
  });

  const data = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to save device token');
  }
}

function guessImageMeta(uri: string): { mimeType: string; fileName: string } {
  const lower = uri.toLowerCase();
  if (lower.includes('.png')) return { mimeType: 'image/png', fileName: 'avatar.png' };
  if (lower.includes('.webp')) return { mimeType: 'image/webp', fileName: 'avatar.webp' };
  if (lower.includes('.gif')) return { mimeType: 'image/gif', fileName: 'avatar.gif' };
  return { mimeType: 'image/jpeg', fileName: 'avatar.jpg' };
}

export async function signupUser(input: SignupInput): Promise<SignupResponse> {
  const formData = new FormData();
  formData.append('email', input.email.trim().toLowerCase());
  formData.append('password', input.password);
  formData.append('name', input.name.trim());
  formData.append('gender', input.gender);

  if (input.deviceToken) {
    formData.append('deviceToken', input.deviceToken);
  }

  if (input.avatarUri) {
    const { mimeType, fileName } = guessImageMeta(input.avatarUri);
    formData.append('avatar', {
      uri: input.avatarUri,
      type: mimeType,
      name: fileName,
    } as unknown as Blob);
  }

  const response = await fetch(`${API_BASE_URL}/api/users/signup`, {
    method: 'POST',
    body: formData,
  });

  const data = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Sign up failed');
  }

  return data as SignupResponse;
}

export async function loginUser(input: LoginInput): Promise<LoginResponse> {
  const response = await fetch(`${API_BASE_URL}/api/users/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: input.email.trim().toLowerCase(),
      password: input.password,
      ...(input.deviceToken ? { deviceToken: input.deviceToken } : {}),
    }),
  });

  const data = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Sign in failed');
  }

  return data as LoginResponse;
}

export interface UsersListResponse {
  users: ApiUser[];
  total: number;
  skip: number;
  limit: number;
}

export interface FriendsListResponse {
  friends: ApiUser[];
  total: number;
  skip: number;
  limit: number;
}

function normalizeApiUser(user: Partial<ApiUser> & { id: string; name: string }): ApiUser {
  return {
    id: user.id,
    name: user.name,
    avatar: user.avatar ?? '',
    gender: user.gender ?? 'male',
    level: user.level ?? 0,
    isVip: user.isVip ?? false,
    vipLevel: user.vipLevel ?? 0,
    coins: user.coins ?? 0,
    diamonds: user.diamonds ?? 0,
    followers: user.followers ?? 0,
    following: user.following ?? 0,
    friends: user.friends ?? 0,
    visitors: user.visitors ?? 0,
    bio: user.bio ?? '',
    email: user.email,
    specialId: user.specialId,
    frameUrl: user.frameUrl,
    equippedFrameId: user.equippedFrameId ?? null,
    entryEffect: user.entryEffect ?? '',
    entryEffectUrl: user.entryEffectUrl ?? '',
    equippedEntryId: user.equippedEntryId ?? null,
    ownedEntries: user.ownedEntries ?? [],
    themeUrl: user.themeUrl,
    equippedThemeId: user.equippedThemeId ?? null,
  };
}

export async function fetchFriends(skip = 0, limit = 50): Promise<FriendsListResponse> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const params = new URLSearchParams({ skip: String(skip), limit: String(limit) });
  const response = await fetch(`${API_BASE_URL}/api/users/me/friends?${params}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = (await response.json().catch(() => ({}))) as FriendsListResponse & { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to load friends');
  }

  return {
    ...data,
    friends: (data.friends ?? []).map(normalizeApiUser),
  };
}

export async function fetchUsers(skip = 0, limit = 50): Promise<UsersListResponse> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const params = new URLSearchParams({ skip: String(skip), limit: String(limit) });
  const response = await fetch(`${API_BASE_URL}/api/users?${params}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = (await response.json().catch(() => ({}))) as UsersListResponse & { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to load users');
  }

  return data;
}

export interface ApiFriendRequestItem {
  id: string;
  user: ApiUser;
  createdAt: string;
}

export interface FriendRequestsResponse {
  friendRequests: ApiFriendRequestItem[];
}

export async function fetchFriendRequests(): Promise<FriendRequestsResponse> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/users/me/friend-requests`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = (await response.json().catch(() => ({}))) as FriendRequestsResponse & { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to load friend requests');
  }

  return data;
}

export interface RespondFriendRequestResponse {
  ok: boolean;
  status: 'accepted' | 'rejected';
  fromUser: Pick<ApiUser, 'followers' | 'following' | 'friends' | 'visitors'> | null;
  toUser: Pick<ApiUser, 'followers' | 'following' | 'friends' | 'visitors'> | null;
}

export async function respondFriendRequest(
  requestId: string,
  action: 'accept' | 'reject',
): Promise<RespondFriendRequestResponse> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(
    `${API_BASE_URL}/api/users/friend-requests/${requestId}/respond`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ action }),
    },
  );

  const data = (await response.json().catch(() => ({}))) as RespondFriendRequestResponse & { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to respond to friend request');
  }

  return data;
}

export interface SendFriendRequestResponse {
  message: string;
}

export async function sendFriendRequest(userId: string): Promise<SendFriendRequestResponse> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/users/${userId}/friend-request`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = (await response.json().catch(() => ({}))) as SendFriendRequestResponse & { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to send friend request');
  }

  return data;
}

export interface ConversationsResponse {
  conversations: PMConversation[];
  skip: number;
  limit: number;
}

export interface ConversationWithUserResponse {
  conversation: PMConversation;
}

export interface SendMessageResponse {
  message: PrivateMessage;
  conversationId: string;
  isFriend: boolean;
  coinCost: number;
}

export interface UploadChatImageResponse {
  imageUrl: string;
  publicId: string;
}

function mapApiUserToPmUser(user: Partial<ApiUser> & { id: string; name: string }): PMConversation['user'] {
  const normalized = normalizeApiUser(user);
  return {
    ...normalized,
    avatar: normalized.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(normalized.name)}`,
  };
}

function mapConversationRow(row: PMConversation): PMConversation {
  return {
    ...row,
    user: mapApiUserToPmUser(row.user),
    messages: row.messages ?? [],
  };
}

export async function fetchConversations(skip = 0, limit = 50): Promise<ConversationsResponse> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const params = new URLSearchParams({ skip: String(skip), limit: String(limit) });
  const response = await fetch(`${API_BASE_URL}/api/chat/conversations?${params}`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });

  const data = (await response.json().catch(() => ({}))) as ConversationsResponse & { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to load conversations');
  }

  return {
    ...data,
    conversations: (data.conversations ?? []).map(mapConversationRow),
  };
}

export async function fetchConversationWithUser(userId: string): Promise<ConversationWithUserResponse> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/chat/conversations/with/${userId}`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });

  const data = (await response.json().catch(() => ({}))) as ConversationWithUserResponse & { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to load conversation');
  }

  return {
    conversation: mapConversationRow(data.conversation),
  };
}

export async function markConversationRead(conversationId: string): Promise<void> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/chat/conversations/${conversationId}/read`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });

  const data = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to mark conversation read');
  }
}

export async function uploadChatImage(uri: string): Promise<UploadChatImageResponse> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const formData = new FormData();
  const { mimeType, fileName } = guessImageMeta(uri);
  formData.append('image', {
    uri,
    type: mimeType,
    name: fileName,
  } as unknown as Blob);

  const response = await fetch(`${API_BASE_URL}/api/chat/upload-image`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });

  const data = (await response.json().catch(() => ({}))) as UploadChatImageResponse & { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to upload image');
  }

  return data;
}

export async function viewChatImage(messageId: string): Promise<PrivateMessage> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/chat/messages/${messageId}/view-image`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });

  const data = (await response.json().catch(() => ({}))) as { message?: PrivateMessage; error?: string };
  if (!response.ok || !data.message) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to view image');
  }

  return data.message;
}

export async function sendChatMessage(input: {
  receiverId: string;
  text?: string;
  type?: PrivateMessage['type'];
  imageUrl?: string;
  imageLevel?: PrivateMessage['imageLevel'];
  giftIcon?: string;
  giftName?: string;
  broadcast?: PrivateMessage['broadcast'];
}): Promise<SendMessageResponse> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/chat/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
  });

  const data = (await response.json().catch(() => ({}))) as SendMessageResponse & { error?: string; code?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to send message');
  }

  return data;
}

export interface CreateTopUpIntentResponse {
  clientSecret: string;
  paymentIntentId: string;
}

export async function createTopUpIntent(packageId: string): Promise<CreateTopUpIntentResponse> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/payments/create-payment-intent`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ packageId }),
  });

  const data = (await response.json().catch(() => ({}))) as CreateTopUpIntentResponse & { error?: string };
  if (!response.ok || !data.clientSecret) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to start payment');
  }

  return data;
}

export interface ConfirmTopUpResponse {
  ok: boolean;
  coinsAdded: number;
  coins: number;
}

export async function confirmTopUp(paymentIntentId: string): Promise<ConfirmTopUpResponse> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/payments/confirm`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ paymentIntentId }),
  });

  const data = (await response.json().catch(() => ({}))) as ConfirmTopUpResponse & { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to confirm payment');
  }

  return data;
}

export interface PaymentHistoryItem {
  id: string;
  paymentIntentId: string;
  packageId: string;
  coins: number;
  amount: number;
  currency: string;
  status: string;
  createdAt: string;
}

export interface PaymentHistoryResponse {
  payments: PaymentHistoryItem[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export async function fetchPaymentHistory(page = 1, limit = 20): Promise<PaymentHistoryResponse> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  const response = await fetch(`${API_BASE_URL}/api/payments/history?${params}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = (await response.json().catch(() => ({}))) as PaymentHistoryResponse & { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to load payment history');
  }

  return data;
}

type ApiStatusUser = Pick<User, 'id' | 'name' | 'avatar' | 'level' | 'isVip' | 'vipLevel'> | null;

type ApiStatusPost = Omit<StatusPost, 'user'> & { user: ApiStatusUser };

type ApiStatusStory = Omit<StatusStory, 'user' | 'posts'> & {
  user: ApiStatusUser;
  posts: ApiStatusPost[];
};

function normalizeStatusUser(user: ApiStatusUser): User {
  return {
    id: user?.id ?? '',
    name: user?.name ?? 'Unknown',
    avatar:
      user?.avatar ||
      `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.name ?? 'U')}`,
    level: user?.level ?? 0,
    gender: 'male',
    isVip: user?.isVip ?? false,
    vipLevel: user?.vipLevel ?? 0,
    coins: 0,
    diamonds: 0,
    followers: 0,
    following: 0,
    friends: 0,
    visitors: 0,
    bio: '',
  };
}

function normalizeStatusPost(post: ApiStatusPost): StatusPost {
  return {
    ...post,
    user: normalizeStatusUser(post.user),
  };
}

/** Optionally-authenticated headers: sends the Bearer token if a session exists. */
async function optionalAuthHeaders(): Promise<Record<string, string>> {
  const token = await getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export interface StatusPostsResponse {
  items: StatusPost[];
  total: number;
  skip: number;
  limit: number;
}

export async function fetchStatusPosts(
  options: { type?: StatusType; userId?: string; skip?: number; limit?: number } = {},
): Promise<StatusPostsResponse> {
  const params = new URLSearchParams({
    skip: String(options.skip ?? 0),
    limit: String(options.limit ?? 50),
  });
  if (options.type) params.set('type', options.type);
  if (options.userId) params.set('userId', options.userId);

  const response = await fetch(`${API_BASE_URL}/api/statuses?${params}`, {
    method: 'GET',
    headers: await optionalAuthHeaders(),
  });

  const data = (await response.json().catch(() => ({}))) as {
    items?: ApiStatusPost[];
    total?: number;
    skip?: number;
    limit?: number;
    error?: string;
  };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to load status posts');
  }

  return {
    items: (data.items ?? []).map(normalizeStatusPost),
    total: data.total ?? 0,
    skip: data.skip ?? 0,
    limit: data.limit ?? 0,
  };
}

export async function fetchStatusStories(): Promise<StatusStory[]> {
  const response = await fetch(`${API_BASE_URL}/api/statuses/stories`, {
    method: 'GET',
    headers: await optionalAuthHeaders(),
  });

  const data = (await response.json().catch(() => ({}))) as {
    items?: ApiStatusStory[];
    error?: string;
  };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to load stories');
  }

  return (data.items ?? []).map(story => ({
    ...story,
    user: normalizeStatusUser(story.user),
    posts: (story.posts ?? []).map(normalizeStatusPost),
  }));
}

export interface UploadStatusMediaResponse {
  mediaUrl: string;
  publicId: string;
  thumbnailUrl?: string;
}

function guessMediaMeta(uri: string, kind: 'photo' | 'video'): { mimeType: string; fileName: string } {
  if (kind === 'photo') {
    const { mimeType, fileName } = guessImageMeta(uri);
    return { mimeType, fileName: fileName.replace('avatar', 'status') };
  }
  const lower = uri.toLowerCase();
  if (lower.includes('.mov')) return { mimeType: 'video/quicktime', fileName: 'status.mov' };
  if (lower.includes('.webm')) return { mimeType: 'video/webm', fileName: 'status.webm' };
  return { mimeType: 'video/mp4', fileName: 'status.mp4' };
}

export async function uploadStatusMedia(uri: string, kind: 'photo' | 'video'): Promise<UploadStatusMediaResponse> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const formData = new FormData();
  const { mimeType, fileName } = guessMediaMeta(uri, kind);
  formData.append('media', {
    uri,
    type: mimeType,
    name: fileName,
  } as unknown as Blob);

  const response = await fetch(`${API_BASE_URL}/api/statuses/upload-media`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });

  const data = (await response.json().catch(() => ({}))) as UploadStatusMediaResponse & { error?: string };
  if (!response.ok || !data.mediaUrl) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to upload media');
  }

  return data;
}

export interface CreateStatusPostInput {
  type: StatusType;
  mediaUrl?: string;
  mediaPublicId?: string;
  thumbnailUrl?: string;
  text?: string;
  caption?: string;
  duration?: number;
}

export async function createStatusPost(input: CreateStatusPostInput): Promise<StatusPost> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/statuses`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
  });

  const data = (await response.json().catch(() => ({}))) as ApiStatusPost & { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to create status');
  }

  return normalizeStatusPost(data);
}

export async function recordStatusView(postId: string): Promise<void> {
  // Fire-and-forget: a failed view ping should never surface to the user.
  try {
    await fetch(`${API_BASE_URL}/api/statuses/${postId}/view`, { method: 'POST' });
  } catch {
    // ignore
  }
}

export async function likeStatusPost(postId: string): Promise<StatusPost> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/statuses/${postId}/like`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });

  const data = (await response.json().catch(() => ({}))) as ApiStatusPost & { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to like post');
  }

  return normalizeStatusPost(data);
}

export interface ShareStatusResponse {
  shares: number;
  isShared: boolean;
}

export async function shareStatusPost(postId: string): Promise<ShareStatusResponse> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/statuses/${postId}/share`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });

  const data = (await response.json().catch(() => ({}))) as {
    shares?: number;
    isShared?: boolean;
    error?: string;
  };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to share post');
  }

  return {
    shares: data.shares ?? 0,
    isShared: data.isShared ?? true,
  };
}

type ApiStatusComment = Omit<StatusComment, 'user'> & { user: ApiStatusUser };

function normalizeStatusComment(comment: ApiStatusComment): StatusComment {
  return {
    ...comment,
    user: normalizeStatusUser(comment.user),
  };
}

export interface StatusCommentsResponse {
  items: StatusComment[];
  total: number;
  skip: number;
  limit: number;
}

export async function fetchStatusComments(
  postId: string,
  options: { skip?: number; limit?: number } = {},
): Promise<StatusCommentsResponse> {
  const params = new URLSearchParams({
    skip: String(options.skip ?? 0),
    limit: String(options.limit ?? 50),
  });

  const response = await fetch(`${API_BASE_URL}/api/statuses/${postId}/comments?${params}`, {
    method: 'GET',
  });

  const data = (await response.json().catch(() => ({}))) as {
    items?: ApiStatusComment[];
    total?: number;
    skip?: number;
    limit?: number;
    error?: string;
  };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to load comments');
  }

  return {
    items: (data.items ?? []).map(normalizeStatusComment),
    total: data.total ?? 0,
    skip: data.skip ?? 0,
    limit: data.limit ?? 0,
  };
}

export async function createStatusComment(
  postId: string,
  text: string,
): Promise<StatusComment & { postComments: number }> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/statuses/${postId}/comments`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text }),
  });

  const data = (await response.json().catch(() => ({}))) as ApiStatusComment & {
    postComments?: number;
    error?: string;
  };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to post comment');
  }

  return {
    ...normalizeStatusComment(data),
    postComments: data.postComments ?? 0,
  };
}

export async function getCurrentUser(): Promise<ApiUser> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/users/me`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = (await response.json().catch(() => ({}))) as MeResponse & { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to load profile');
  }

  if (!data.user) {
    throw new Error('Failed to load profile');
  }

  return normalizeApiUser(data.user);
}

export function mapApiUserToUser(user: ApiUser): User {
  return {
    id: user.id,
    name: user.name,
    avatar: user.avatar,
    level: user.level,
    gender: user.gender,
    isVip: user.isVip,
    vipLevel: user.vipLevel,
    coins: user.coins,
    diamonds: user.diamonds,
    followers: user.followers,
    following: user.following,
    friends: user.friends,
    visitors: user.visitors,
    bio: user.bio,
    specialId: user.specialId,
    frameUrl: user.frameUrl,
    entryEffect: user.entryEffect,
  };
}

export async function fetchUserProfile(userId: string): Promise<ApiUser> {
  const token = await getAuthToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}/api/users/${encodeURIComponent(userId)}`, {
    method: 'GET',
    headers,
  });

  const data = (await response.json().catch(() => ({}))) as Partial<ApiUser> & { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to load profile');
  }
  if (!data.id || !data.name) {
    throw new Error('Failed to load profile');
  }

  return normalizeApiUser(data as ApiUser);
}

export interface ApiPartyRoomUser {
  id: string;
  name: string;
  avatar?: string;
  externalId?: string;
  level?: number;
  isVip?: boolean;
  vipLevel?: number;
  themeUrl?: string;
  frameUrl?: string;
}

export interface ApiPartyRoomMember {
  user: ApiPartyRoomUser;
  joinedAt?: string;
}

export interface ApiPartyRoom {
  id: string;
  name: string;
  host: ApiPartyRoomUser;
  hostUserId: string;
  members: ApiPartyRoomMember[];
  memberCount: number;
  maxSeats: number;
  type: 'audio' | 'video';
  isPrivate: boolean;
  status: 'active' | 'ended';
  createdAt?: string;
  updatedAt?: string;
}

export interface PartyRoomListResponse {
  items: ApiPartyRoom[];
  total: number;
  skip: number;
  limit: number;
}

function mapApiPartyRoomUserToUser(user: ApiPartyRoomUser): User {
  return {
    id: user.id,
    name: user.name,
    avatar: user.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}`,
    level: user.level ?? 1,
    gender: 'male',
    isVip: user.isVip ?? false,
    vipLevel: user.vipLevel,
    coins: 0,
    diamonds: 0,
    followers: 0,
    following: 0,
    friends: 0,
    visitors: 0,
    bio: '',
    themeUrl: user.themeUrl,
    frameUrl: user.frameUrl,
  };
}

export function mapApiPartyRoomToPartyRoom(doc: ApiPartyRoom): PartyRoom {
  const host = doc.host
    ? mapApiPartyRoomUserToUser(doc.host)
    : doc.members?.[0]?.user
      ? mapApiPartyRoomUserToUser(doc.members[0].user)
      : mapApiPartyRoomUserToUser({
          id: 'unknown',
          name: 'Host',
          avatar: '',
          level: 1,
        });
  const maxSeats = doc.maxSeats ?? 4;
  const memberUsers = (doc.members ?? [])
    .map((m) => mapApiPartyRoomUserToUser(m.user))
    .filter((user, index, all) => all.findIndex(u => u.id === user.id) === index);
  const otherMembers = memberUsers.filter(u => u.id !== host.id);
  const seats: Seat[] = Array.from({ length: maxSeats }, (_, index) => {
    const user = index === 0 ? host : (otherMembers[index - 1] ?? null);
    return {
      index,
      user,
      isMuted: false,
      isSpeaking: false,
      isLocked: false,
    };
  });

  return {
    id: doc.id,
    name: doc.name,
    host,
    coverImage: host.avatar,
    memberCount: doc.memberCount ?? memberUsers.length,
    maxSeats,
    type: doc.type ?? 'audio',
    isPrivate: doc.isPrivate ?? false,
    category: doc.type === 'video' ? 'Video' : 'Audio',
    seats,
    members: memberUsers,
    welcomeMessage: 'Welcome! Be nice & have fun',
  };
}

async function parsePartyRoomResponse(response: Response): Promise<ApiPartyRoom> {
  const data = (await response.json().catch(() => ({}))) as ApiPartyRoom & { error?: string; room?: ApiPartyRoom };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Party room request failed');
  }
  if (data.room) {
    return data.room;
  }
  return data;
}

export async function listPartyRooms(params?: {
  status?: 'active' | 'ended';
  type?: 'audio' | 'video';
  skip?: number;
  limit?: number;
}): Promise<PartyRoomListResponse> {
  const search = new URLSearchParams();
  if (params?.status) search.set('status', params.status);
  if (params?.type) search.set('type', params.type);
  if (params?.skip != null) search.set('skip', String(params.skip));
  if (params?.limit != null) search.set('limit', String(params.limit));

  const response = await fetch(`${API_BASE_URL}/api/party-rooms?${search}`);
  const data = (await response.json().catch(() => ({}))) as PartyRoomListResponse & { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to load party rooms');
  }
  return data;
}

export async function fetchPartyRoom(roomId: string): Promise<ApiPartyRoom> {
  const response = await fetch(`${API_BASE_URL}/api/party-rooms/${roomId}`);
  return parsePartyRoomResponse(response);
}

export async function createPartyRoom(input: {
  name: string;
  type?: 'audio' | 'video';
  isPrivate?: boolean;
}): Promise<ApiPartyRoom> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/party-rooms`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
  });
  return parsePartyRoomResponse(response);
}

export async function joinPartyRoom(roomId: string): Promise<ApiPartyRoom> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/party-rooms/${roomId}/join`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return parsePartyRoomResponse(response);
}

export async function kickPartyRoomMember(roomId: string, userId: string): Promise<ApiPartyRoom> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/party-rooms/${encodeURIComponent(roomId)}/kick`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ userId }),
  });
  return parsePartyRoomResponse(response);
}

export async function leavePartyRoom(roomId: string): Promise<ApiPartyRoom | null> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/party-rooms/${encodeURIComponent(roomId)}/leave`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = (await response.json().catch(() => ({}))) as ApiPartyRoom & {
    error?: string;
    ok?: boolean;
    room?: ApiPartyRoom;
  };

  if (response.status === 409) {
    // Already not in the room — safe to proceed with local cleanup.
    return null;
  }

  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to leave party room');
  }

  if (data.room) {
    return data.room;
  }

  return data.id ? data : null;
}

export interface ZegoPublicConfig {
  appId: string;
  appSign: string;
  serverUrl: string;
  enabled: boolean;
  isConfigured: boolean;
}

export async function fetchZegoPublicConfig(): Promise<ZegoPublicConfig> {
  const response = await fetch(`${API_BASE_URL}/api/app-settings/zego/public`);
  const data = (await response.json().catch(() => ({}))) as ZegoPublicConfig & { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to load ZegoCloud config');
  }
  return data;
}

export interface ApiGift {
  id: string;
  name: string;
  icon: string;
  price: number;
  category?: string;
  isAnimated?: boolean;
  svgaUrl?: string;
  animationFile?: {
    format?: string;
    url?: string;
    fileName?: string;
    fileSize?: number;
  };
  soundUrl?: string;
  soundFile?: {
    format?: string;
    url?: string;
    fileName?: string;
    fileSize?: number;
  };
}

export interface ListGiftsResponse {
  items: ApiGift[];
  total: number;
  skip: number;
  limit: number;
}

export async function listGifts(params?: { skip?: number; limit?: number }): Promise<ListGiftsResponse> {
  const skip = params?.skip ?? 0;
  const limit = params?.limit ?? 100;
  const response = await fetch(`${API_BASE_URL}/api/gifts?skip=${skip}&limit=${limit}`);
  const data = (await response.json().catch(() => ({}))) as ListGiftsResponse & {
    gifts?: ApiGift[];
    error?: string;
  };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to load gifts');
  }
  const items = data.gifts ?? data.items ?? [];
  return {
    items,
    total: data.total ?? items.length,
    skip: data.skip ?? skip,
    limit: data.limit ?? limit,
  };
}

export function mapApiGiftToGift(api: ApiGift): Gift {
  const category = (['popular', 'luxury', 'romantic', 'funny'].includes(api.category ?? '')
    ? api.category
    : 'funny') as Gift['category'];
  const svgaUrl = api.svgaUrl?.trim() || api.animationFile?.url?.trim() || undefined;
  const soundUrl = api.soundUrl?.trim() || api.soundFile?.url?.trim() || undefined;

  return {
    id: api.id,
    name: api.name,
    icon: api.icon || '🎁',
    price: api.price,
    category,
    isAnimated: Boolean(api.isAnimated || svgaUrl),
    svgaUrl,
    animationFile: svgaUrl
      ? {
          format: 'svga',
          url: svgaUrl,
          fileName: api.animationFile?.fileName,
        }
      : undefined,
    soundUrl,
    soundFile: soundUrl
      ? {
          format: (api.soundFile?.format === 'wav' || api.soundFile?.format === 'ogg' || api.soundFile?.format === 'aac'
            ? api.soundFile.format
            : 'mp3'),
          url: soundUrl,
          fileName: api.soundFile?.fileName,
          fileSize: api.soundFile?.fileSize,
        }
      : undefined,
  };
}

export interface SendRoomGiftInput {
  giftId: string;
  giftPrice: number;
  count: number;
  receiverIds?: string[];
  roomId?: string;
}

export interface SendRoomGiftResponse {
  ok: boolean;
  coins: number;
  totalCost: number;
  unitPrice: number;
  count: number;
}

export async function sendRoomGift(input: SendRoomGiftInput): Promise<SendRoomGiftResponse> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/gifts/send`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      giftId: input.giftId,
      giftPrice: input.giftPrice,
      count: input.count,
      receiverIds: input.receiverIds ?? [],
      roomId: input.roomId,
    }),
  });

  const data = (await response.json().catch(() => ({}))) as SendRoomGiftResponse & {
    error?: string;
    code?: string;
  };

  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to send gift');
  }

  return data;
}

export interface SettleTeenPattiRoundInput {
  roundId: string;
  roomId?: string;
  totalBet: number;
  coinsWon: number;
  winner: 'A' | 'B' | 'C';
}

export interface SettleTeenPattiRoundResponse {
  ok: boolean;
  coins: number;
  netCoins: number;
  coinsAdded: number;
  totalBet: number;
  coinsWon: number;
  alreadySettled?: boolean;
}

export async function settleTeenPattiRound(
  input: SettleTeenPattiRoundInput,
): Promise<SettleTeenPattiRoundResponse> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/games/teen-patti/settle`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      roundId: input.roundId,
      roomId: input.roomId,
      totalBet: input.totalBet,
      coinsWon: input.coinsWon,
      winner: input.winner,
    }),
  });

  const data = (await response.json().catch(() => ({}))) as SettleTeenPattiRoundResponse & {
    error?: string;
    code?: string;
  };

  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to settle Teen Patti round');
  }

  return data;
}

export interface ApiEmoji {
  id: string;
  name: string;
  preview: string;
  format: EmojiSticker['format'];
  setId: string;
  order: number;
  svgaUrl?: string;
  animationFile?: {
    format?: string;
    url?: string;
    fileName?: string;
    fileSize?: number;
  };
}

export interface ListEmojisResponse {
  items: ApiEmoji[];
  total: number;
  skip: number;
  limit: number;
}

export interface ApiEmojiSet {
  id: string;
  name: string;
  icon: string;
  isEnabled: boolean;
  order: number;
  createdAt: number;
  emojis?: ApiEmoji[];
}

export interface ListEmojiSetsResponse {
  items: ApiEmojiSet[];
  total: number;
  skip: number;
  limit: number;
}

export async function listEmojis(params?: {
  skip?: number;
  limit?: number;
  setId?: string;
}): Promise<ListEmojisResponse> {
  const skip = params?.skip ?? 0;
  const limit = params?.limit ?? 100;
  const query = new URLSearchParams({
    skip: String(skip),
    limit: String(limit),
  });
  if (params?.setId) {
    query.set('setId', params.setId);
  }

  const response = await fetch(`${EMOJIS_API_URL}?${query.toString()}`);
  const data = (await response.json().catch(() => ({}))) as ListEmojisResponse & {
    error?: string;
  };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to load emojis');
  }

  return {
    items: data.items ?? [],
    total: data.total ?? data.items?.length ?? 0,
    skip: data.skip ?? skip,
    limit: data.limit ?? limit,
  };
}

export async function listEmojiSets(params?: {
  skip?: number;
  limit?: number;
  enabled?: boolean;
}): Promise<ListEmojiSetsResponse> {
  const skip = params?.skip ?? 0;
  const limit = params?.limit ?? 50;
  const query = new URLSearchParams({
    skip: String(skip),
    limit: String(limit),
  });
  if (params?.enabled) {
    query.set('enabled', 'true');
  }

  const response = await fetch(`${API_BASE_URL}/api/emoji-sets?${query.toString()}`);
  const data = (await response.json().catch(() => ({}))) as ListEmojiSetsResponse & {
    error?: string;
  };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to load emoji sets');
  }

  return {
    items: data.items ?? [],
    total: data.total ?? data.items?.length ?? 0,
    skip: data.skip ?? skip,
    limit: data.limit ?? limit,
  };
}

export function mapApiEmojiToSticker(api: ApiEmoji): EmojiSticker {
  const svgaUrl = api.svgaUrl?.trim() || api.animationFile?.url?.trim() || undefined;
  const format = (['svga', 'gif', 'webp', 'vap'].includes(api.format ?? '')
    ? api.format
    : 'svga') as EmojiSticker['format'];

  return {
    id: api.id,
    name: api.name,
    preview: api.preview,
    format,
    setId: api.setId,
    order: api.order ?? 0,
    svgaUrl,
    animationFile: svgaUrl
      ? {
          format: format === 'gif' || format === 'webp' || format === 'vap' ? format : 'svga',
          url: svgaUrl,
          fileName: api.animationFile?.fileName,
          fileSize: api.animationFile?.fileSize,
        }
      : undefined,
  };
}

export function mapApiEmojiSetToEmojiSet(api: ApiEmojiSet, emojis: EmojiSticker[] = []): EmojiSet {
  return {
    id: api.id,
    name: api.name,
    icon: api.icon || '😀',
    isEnabled: api.isEnabled !== false,
    order: api.order ?? 0,
    createdAt: api.createdAt ?? Date.now(),
    emojis,
  };
}

export interface ApiFrame {
  id: string;
  name: string;
  price: number;
  durationDays: number;
  svgaUrl?: string;
  animationFile?: {
    format?: string;
    url?: string;
    fileName?: string;
    fileSize?: number;
  };
}

export interface ListFramesResponse {
  items: ApiFrame[];
  total: number;
  skip: number;
  limit: number;
}

const FRAME_RARITY_COLORS: Record<AvatarFrame['rarity'], readonly [string, string]> = {
  common: ['#00D4FF', '#0A84FF'],
  rare: ['#FFD700', '#FF9500'],
  epic: ['#A594FF', '#FF2D55'],
  legendary: ['#7B61FF', '#FF2D55'],
};

function frameRarityFromPrice(price: number): AvatarFrame['rarity'] {
  if (price >= 3000) return 'legendary';
  if (price >= 1500) return 'epic';
  if (price >= 500) return 'rare';
  return 'common';
}

export async function listFrames(params?: { skip?: number; limit?: number }): Promise<ListFramesResponse> {
  const skip = params?.skip ?? 0;
  const limit = params?.limit ?? 100;
  const response = await fetch(`${API_BASE_URL}/api/frames?skip=${skip}&limit=${limit}`);
  const data = (await response.json().catch(() => ({}))) as ListFramesResponse & { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to load frames');
  }
  return {
    items: data.items ?? [],
    total: data.total ?? data.items?.length ?? 0,
    skip: data.skip ?? skip,
    limit: data.limit ?? limit,
  };
}

export function mapApiFrameToAvatarFrame(api: ApiFrame, extras?: Partial<AvatarFrame>): AvatarFrame {
  const svgaUrl = api.svgaUrl?.trim() || api.animationFile?.url?.trim() || undefined;
  const rarity = frameRarityFromPrice(api.price);
  return {
    id: api.id,
    name: api.name,
    preview: '✨',
    price: api.price,
    durationDays: api.durationDays,
    rarity,
    colors: FRAME_RARITY_COLORS[rarity],
    isAnimated: Boolean(svgaUrl),
    requiredVipLevel: 0,
    isOwned: false,
    isEquipped: false,
    animationFile: svgaUrl
      ? {
          format: 'svga',
          url: svgaUrl,
          fileName: api.animationFile?.fileName,
          fileSize: api.animationFile?.fileSize,
        }
      : undefined,
    ...extras,
  };
}

export interface OwnedFrameItem {
  frameId: string;
  expiresAt: string;
  purchasedAt?: string;
  frame: ApiFrame | null;
}

export interface ListOwnedFramesResponse {
  items: OwnedFrameItem[];
  equippedFrameId: string | null;
  frameUrl: string;
}

export interface PurchaseFrameResponse {
  ok: boolean;
  coins: number;
  totalCost: number;
  durationDays: number;
  expiresAt: string;
  frame: ApiFrame;
}

export interface EquipFrameResponse {
  ok: boolean;
  frameUrl: string;
  equippedFrameId: string | null;
  frame?: ApiFrame;
  expiresAt?: string;
}

export async function listOwnedFrames(): Promise<ListOwnedFramesResponse> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/frames/owned`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = (await response.json().catch(() => ({}))) as ListOwnedFramesResponse & { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to load owned frames');
  }
  return {
    items: data.items ?? [],
    equippedFrameId: data.equippedFrameId ?? null,
    frameUrl: data.frameUrl ?? '',
  };
}

export async function purchaseFrame(params: {
  frameId: string;
  durationDays: number;
}): Promise<PurchaseFrameResponse> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/frames/purchase`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params),
  });
  const data = (await response.json().catch(() => ({}))) as PurchaseFrameResponse & {
    error?: string;
    code?: string;
  };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to purchase frame');
  }
  return data;
}

export async function equipFrameOnProfile(frameId: string | null): Promise<EquipFrameResponse> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/frames/equip`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ frameId }),
  });
  const data = (await response.json().catch(() => ({}))) as EquipFrameResponse & { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to equip frame');
  }
  return data;
}

export function mapOwnedFrameToAvatarFrame(
  owned: OwnedFrameItem,
  equippedFrameId?: string | null,
): AvatarFrame | null {
  if (!owned.frame) return null;
  return mapApiFrameToAvatarFrame(owned.frame, {
    isOwned: true,
    isEquipped: equippedFrameId != null && owned.frameId === equippedFrameId,
    expiresAt: owned.expiresAt ? new Date(owned.expiresAt).getTime() : undefined,
  });
}

export interface ApiEntry {
  id: string;
  name: string;
  price: number;
  durationDays?: number;
  svgaUrl?: string;
  animationFile?: {
    format?: string;
    url?: string;
    fileName?: string;
    fileSize?: number;
  };
}

export interface ListEntriesResponse {
  items: ApiEntry[];
  total: number;
  skip: number;
  limit: number;
}

const ENTRY_RARITY_COLORS: Record<EntryEffect['rarity'], readonly [string, string]> = {
  common: ['#FFD700', '#FFA500'],
  rare: ['#0A84FF', '#00D4FF'],
  epic: ['#FF2D55', '#FF6B00'],
  legendary: ['#FFD700', '#7B61FF'],
};

function entryRarityFromPrice(price: number): EntryEffect['rarity'] {
  if (price >= 5000) return 'legendary';
  if (price >= 2000) return 'epic';
  if (price >= 800) return 'rare';
  return 'common';
}

export async function listEntries(params?: { skip?: number; limit?: number }): Promise<ListEntriesResponse> {
  const skip = params?.skip ?? 0;
  const limit = params?.limit ?? 100;
  const response = await fetch(`${API_BASE_URL}/api/entries?skip=${skip}&limit=${limit}`);
  const data = (await response.json().catch(() => ({}))) as ListEntriesResponse & { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to load entries');
  }
  return {
    items: data.items ?? [],
    total: data.total ?? data.items?.length ?? 0,
    skip: data.skip ?? skip,
    limit: data.limit ?? limit,
  };
}

export function mapApiEntryToEntryEffect(api: ApiEntry, extras?: Partial<EntryEffect>): EntryEffect {
  const svgaUrl = api.svgaUrl?.trim() || api.animationFile?.url?.trim() || undefined;
  const rarity = entryRarityFromPrice(api.price);
  return {
    id: api.id,
    name: api.name,
    preview: '✨',
    price: api.price,
    durationDays: api.durationDays ?? 7,
    rarity,
    colors: ENTRY_RARITY_COLORS[rarity],
    description: api.name,
    isAnimated: Boolean(svgaUrl),
    requiredVipLevel: 0,
    isOwned: false,
    isEquipped: false,
    animationFile: svgaUrl
      ? {
          format: 'svga',
          url: svgaUrl,
          fileName: api.animationFile?.fileName,
          fileSize: api.animationFile?.fileSize,
        }
      : undefined,
    ...extras,
  };
}

export interface OwnedEntryItem {
  entryId: string;
  expiresAt: string;
  purchasedAt?: string;
  entry: ApiEntry | null;
}

export interface ListOwnedEntriesResponse {
  items: OwnedEntryItem[];
  equippedEntryId: string | null;
  entryEffectUrl: string;
}

export interface PurchaseEntryResponse {
  ok: boolean;
  coins: number;
  totalCost: number;
  durationDays: number;
  expiresAt: string;
  entry: ApiEntry;
  equippedEntryId?: string | null;
  entryEffectUrl?: string;
  ownedEntries?: ApiOwnedEntry[];
}

export interface EquipEntryResponse {
  ok: boolean;
  entryEffectUrl: string;
  equippedEntryId: string | null;
  entry?: ApiEntry;
  expiresAt?: string;
}

export async function listOwnedEntries(): Promise<ListOwnedEntriesResponse> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/entries/owned`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = (await response.json().catch(() => ({}))) as ListOwnedEntriesResponse & { error?: string };
  if (!response.ok) {
    const fallbackError =
      typeof data.error === 'string' ? data.error : `Failed to load owned entries (${response.status})`;
    throw new Error(fallbackError);
  }
  return {
    items: Array.isArray(data.items) ? data.items : [],
    equippedEntryId: data.equippedEntryId ?? null,
    entryEffectUrl: data.entryEffectUrl ?? '',
  };
}

export async function purchaseEntry(params: {
  entryId: string;
  durationDays: number;
}): Promise<PurchaseEntryResponse> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/entries/purchase`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params),
  });
  const data = (await response.json().catch(() => ({}))) as PurchaseEntryResponse & {
    error?: string;
    code?: string;
  };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to purchase entry');
  }
  if (!data.expiresAt) {
    throw new Error('Purchase succeeded but server returned an invalid response');
  }
  return data;
}

export async function equipEntryOnProfile(entryId: string | null): Promise<EquipEntryResponse> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/entries/equip`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ entryId }),
  });
  const data = (await response.json().catch(() => ({}))) as EquipEntryResponse & { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to equip entry');
  }
  return data;
}

export function mapOwnedEntryToEntryEffect(
  owned: OwnedEntryItem,
  equippedEntryId?: string | null,
): EntryEffect | null {
  if (!owned.entry) return null;
  return mapApiEntryToEntryEffect(owned.entry, {
    isOwned: true,
    isEquipped: equippedEntryId != null && owned.entryId === equippedEntryId,
    expiresAt: owned.expiresAt ? new Date(owned.expiresAt).getTime() : undefined,
  });
}

export interface ApiTheme {
  id: string;
  name: string;
  price: number;
  imageUrl?: string;
  imageFile?: {
    format?: string;
    url?: string;
    fileName?: string;
    fileSize?: number;
  };
}

export interface ListThemesResponse {
  items: ApiTheme[];
  total: number;
  skip: number;
  limit: number;
}

const THEME_RARITY_COLORS: Record<BroadcastTheme['rarity'], readonly [string, string]> = {
  common: ['#1A0A30', '#0D0D2B'],
  rare: ['#0077B6', '#00B4D8'],
  epic: ['#FF2D55', '#7B61FF'],
  legendary: ['#FFD700', '#7B61FF'],
};

function themeRarityFromPrice(price: number): BroadcastTheme['rarity'] {
  if (price >= 5000) return 'legendary';
  if (price >= 2000) return 'epic';
  if (price >= 800) return 'rare';
  return 'common';
}

export async function listThemes(params?: { skip?: number; limit?: number }): Promise<ListThemesResponse> {
  const skip = params?.skip ?? 0;
  const limit = params?.limit ?? 100;
  const response = await fetch(`${API_BASE_URL}/api/themes?skip=${skip}&limit=${limit}`);
  const data = (await response.json().catch(() => ({}))) as ListThemesResponse & { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to load themes');
  }
  return {
    items: data.items ?? [],
    total: data.total ?? data.items?.length ?? 0,
    skip: data.skip ?? skip,
    limit: data.limit ?? limit,
  };
}

export function mapApiThemeToBroadcastTheme(api: ApiTheme, extras?: Partial<BroadcastTheme>): BroadcastTheme {
  const rarity = themeRarityFromPrice(api.price);
  const colors = THEME_RARITY_COLORS[rarity];
  const imageUrl = api.imageUrl?.trim() || api.imageFile?.url?.trim() || undefined;
  return {
    id: api.id,
    name: api.name,
    preview: '🎨',
    imageUrl,
    price: api.price,
    rarity,
    colors,
    gradientColors: [colors[0], colors[1], '#0B0B1A'] as const,
    description: api.name,
    requiredVipLevel: 0,
    isOwned: false,
    isEquipped: false,
    ...extras,
  };
}

export interface OwnedThemeItem {
  themeId: string;
  expiresAt: string;
  purchasedAt?: string;
  theme: ApiTheme | null;
}

export interface ListOwnedThemesResponse {
  items: OwnedThemeItem[];
  equippedThemeId: string | null;
  themeUrl: string;
}

export function resolveEquippedThemeImageUrl(options: {
  themeUrl?: string | null;
  equippedThemeId?: string | null;
  ownedItems?: OwnedThemeItem[];
}): string {
  const direct = options.themeUrl?.trim();
  if (direct) return resolveMediaUrl(direct);

  const equippedId = options.equippedThemeId?.trim();
  if (!equippedId || !options.ownedItems?.length) return '';

  const owned = options.ownedItems.find((item) => item.themeId === equippedId);
  const fromTheme =
    owned?.theme?.imageUrl?.trim() ||
    owned?.theme?.imageFile?.url?.trim() ||
    '';
  return resolveMediaUrl(fromTheme);
}

export interface PurchaseThemeResponse {
  ok: boolean;
  coins: number;
  totalCost: number;
  durationDays: number;
  expiresAt: string;
  theme: ApiTheme;
}

export interface EquipThemeResponse {
  ok: boolean;
  themeUrl: string;
  equippedThemeId: string | null;
  theme?: ApiTheme;
  expiresAt?: string;
}

export async function listOwnedThemes(): Promise<ListOwnedThemesResponse> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/themes/owned`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = (await response.json().catch(() => ({}))) as ListOwnedThemesResponse & { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to load owned themes');
  }
  return {
    items: data.items ?? [],
    equippedThemeId: data.equippedThemeId ?? null,
    themeUrl: data.themeUrl ?? '',
  };
}

export async function purchaseTheme(params: {
  themeId: string;
  durationDays: number;
}): Promise<PurchaseThemeResponse> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/themes/purchase`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params),
  });
  const data = (await response.json().catch(() => ({}))) as PurchaseThemeResponse & {
    error?: string;
    code?: string;
  };
  if (!response.ok || data.ok === false) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to purchase theme');
  }
  if (typeof data.coins !== 'number') {
    throw new Error('Invalid purchase response from server');
  }
  return data;
}

export async function equipThemeOnProfile(themeId: string | null): Promise<EquipThemeResponse> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}/api/themes/equip`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ themeId }),
  });
  const data = (await response.json().catch(() => ({}))) as EquipThemeResponse & { error?: string };
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Failed to equip theme');
  }
  return data;
}

export function mapOwnedThemeToBroadcastTheme(
  owned: OwnedThemeItem,
  equippedThemeId?: string | null,
): BroadcastTheme | null {
  if (!owned.theme) return null;
  return mapApiThemeToBroadcastTheme(owned.theme, {
    isOwned: true,
    isEquipped: equippedThemeId != null && owned.themeId === equippedThemeId,
    expiresAt: owned.expiresAt ? new Date(owned.expiresAt).getTime() : undefined,
  });
}
