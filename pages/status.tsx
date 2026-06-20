import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Dimensions,
  StatusBar,
  Animated,
  Alert,
  ScrollView,
  Image,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  Platform,
  PermissionsAndroid,
  KeyboardAvoidingView,
  Share,
  Linking,
} from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { useVideoPlayer, VideoView, useEvent } from 'react-native-video';
import FeatureGate from '../components/FeatureGate';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import type { RootStackParamList } from '../types/navigation';
import {
  ArrowLeft,
  Heart,
  MessageCircle,
  Share2,
  Play,
  ImageIcon,
  Type,
  Coins,
  Eye,
  TrendingUp,
  Plus,
  Bookmark,
  MoreHorizontal,
  Film,
  Flame,
  Award,
  X,
  Send,
  MessageSquare,
} from 'lucide-react-native';
import Colors from '../constants/colors';
import { StatusComment, StatusPost, StatusStory, User } from '../types';
import { createStatusComment, createStatusPost, fetchStatusComments, fetchStatusPosts, fetchStatusStories, likeStatusPost, recordStatusView, shareStatusPost, uploadStatusMedia } from '../lib/api';
import { useAuth } from '../providers/AuthProvider';

type StatusNavigation = NativeStackNavigationProp<RootStackParamList, 'Status'>;

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - 48) / 2;

type TabKey = 'shorts' | 'photos' | 'status';

const TABS: { key: TabKey; label: string; icon: React.ReactNode }[] = [
  { key: 'shorts', label: 'Shorts', icon: <Film size={16} color="#FFF" /> },
  { key: 'photos', label: 'Photos', icon: <ImageIcon size={16} color="#FFF" /> },
  { key: 'status', label: 'Status', icon: <Type size={16} color="#FFF" /> },
];

const COINS_PER_1000_LIKES = 10;

function formatNumber(num: number): string {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return num.toString();
}

function timeAgo(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

async function requestGalleryPermission(kind: 'photo' | 'video'): Promise<boolean> {
  if (Platform.OS !== 'android') return true;

  const permission =
    Platform.Version >= 33
      ? kind === 'video'
        ? PermissionsAndroid.PERMISSIONS.READ_MEDIA_VIDEO
        : PermissionsAndroid.PERMISSIONS.READ_MEDIA_IMAGES
      : PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE;

  const alreadyGranted = await PermissionsAndroid.check(permission);
  if (alreadyGranted) return true;

  const result = await PermissionsAndroid.request(permission, {
    title: 'Media Library Permission',
    message: 'Livon needs access to your media library to post a status.',
    buttonNeutral: 'Ask Me Later',
    buttonNegative: 'Cancel',
    buttonPositive: 'Allow',
  });
  return result === PermissionsAndroid.RESULTS.GRANTED;
}

function StoryCircle({ user, hasUnviewed, onPress }: { user: User; hasUnviewed: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.storyItem} onPress={onPress} activeOpacity={0.8}>
      <View style={[styles.storyRing, hasUnviewed ? styles.storyRingActive : styles.storyRingSeen]}>
        <Image source={{ uri: user.avatar }} style={styles.storyAvatar} />
      </View>
      <Text style={styles.storyName} numberOfLines={1}>{user.name.split(' ')[0]}</Text>
    </TouchableOpacity>
  );
}

function VideoShortCard({ post, onLike, onPlay }: { post: StatusPost; onLike: (id: string) => void; onPlay: (post: StatusPost) => void }) {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handleLike = useCallback(() => {
    Animated.sequence([
      Animated.timing(scaleAnim, { toValue: 1.3, duration: 120, useNativeDriver: true }),
      Animated.timing(scaleAnim, { toValue: 1, duration: 120, useNativeDriver: true }),
    ]).start();
    onLike(post.id);
  }, [post.id, onLike, scaleAnim]);

  return (
    <TouchableOpacity style={styles.shortCard} activeOpacity={0.9} onPress={() => onPlay(post)}>
      <Image source={{ uri: post.thumbnailUrl }} style={styles.shortImage} />
      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.85)']}
        style={styles.shortGradient}
      />
      <View style={styles.shortPlayOverlay}>
        <View style={styles.playBtn}>
          <Play size={18} color="#FFF" fill="#FFF" />
        </View>
      </View>
      {post.duration && (
        <View style={styles.durationBadge}>
          <Text style={styles.durationText}>0:{post.duration < 10 ? `0${post.duration}` : post.duration}</Text>
        </View>
      )}
      <View style={styles.shortBottom}>
        <View style={styles.shortUserRow}>
          <Image source={{ uri: post.user.avatar }} style={styles.shortAvatar} />
          <Text style={styles.shortUsername} numberOfLines={1}>{post.user.name.split(' ')[0]}</Text>
        </View>
        {post.caption && (
          <Text style={styles.shortCaption} numberOfLines={2}>{post.caption}</Text>
        )}
        <View style={styles.shortStats}>
          <TouchableOpacity onPress={handleLike} style={styles.shortStatItem}>
            <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
              <Heart size={14} color={post.isLiked ? Colors.primary : '#FFF'} fill={post.isLiked ? Colors.primary : 'transparent'} />
            </Animated.View>
            <Text style={styles.shortStatText}>{formatNumber(post.likes)}</Text>
          </TouchableOpacity>
          <View style={styles.shortStatItem}>
            <Eye size={14} color="#FFF" />
            <Text style={styles.shortStatText}>{formatNumber(post.views)}</Text>
          </View>
        </View>
      </View>
      {post.coinsEarned > 0 && (
        <View style={styles.coinBadge}>
          <Coins size={10} color={Colors.gold} />
          <Text style={styles.coinBadgeText}>{post.coinsEarned}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

function PhotoCard({ post, onLike, onComment, onShare }: { post: StatusPost; onLike: (id: string) => void; onComment: (post: StatusPost) => void; onShare: (post: StatusPost) => void }) {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handleLike = useCallback(() => {
    Animated.sequence([
      Animated.timing(scaleAnim, { toValue: 1.3, duration: 120, useNativeDriver: true }),
      Animated.timing(scaleAnim, { toValue: 1, duration: 120, useNativeDriver: true }),
    ]).start();
    onLike(post.id);
  }, [post.id, onLike, scaleAnim]);

  return (
    <View style={styles.photoCard}>
      <View style={styles.photoHeader}>
        <Image source={{ uri: post.user.avatar }} style={styles.photoAvatar} />
        <View style={styles.photoUserInfo}>
          <Text style={styles.photoUsername}>{post.user.name}</Text>
          <Text style={styles.photoTime}>{timeAgo(post.createdAt)}</Text>
        </View>
        <TouchableOpacity>
          <MoreHorizontal size={20} color={Colors.textMuted} />
        </TouchableOpacity>
      </View>
      <Image source={{ uri: post.mediaUrl }} style={styles.photoImage} />
      {post.caption && (
        <Text style={styles.photoCaption}>{post.caption}</Text>
      )}
      <View style={styles.photoActions}>
        <View style={styles.photoActionsLeft}>
          <TouchableOpacity onPress={handleLike} style={styles.photoActionBtn}>
            <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
              <Heart size={22} color={post.isLiked ? Colors.primary : Colors.text} fill={post.isLiked ? Colors.primary : 'transparent'} />
            </Animated.View>
            <Text style={[styles.photoActionText, post.isLiked && { color: Colors.primary }]}>{formatNumber(post.likes)}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.photoActionBtn} onPress={() => onComment(post)}>
            <MessageCircle size={22} color={Colors.text} />
            <Text style={styles.photoActionText}>{formatNumber(post.comments)}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.photoActionBtn} onPress={() => onShare(post)}>
            <Share2 size={22} color={post.isShared ? Colors.primary : Colors.text} />
            <Text style={[styles.photoActionText, post.isShared && { color: Colors.primary }]}>{formatNumber(post.shares)}</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity>
          <Bookmark size={22} color={Colors.text} />
        </TouchableOpacity>
      </View>
      {post.coinsEarned > 0 && (
        <View style={styles.photoEarnings}>
          <Coins size={14} color={Colors.gold} />
          <Text style={styles.photoEarningsText}>Earned {post.coinsEarned} coins from likes</Text>
        </View>
      )}
      <View style={styles.photoViewCount}>
        <Eye size={12} color={Colors.textMuted} />
        <Text style={styles.photoViewText}>{formatNumber(post.views)} views</Text>
      </View>
    </View>
  );
}

function TextStatusCard({ post, onLike, onComment, onShare }: { post: StatusPost; onLike: (id: string) => void; onComment: (post: StatusPost) => void; onShare: (post: StatusPost) => void }) {
  const bgColors = [
    ['#FF2D55', '#FF6B8A'],
    ['#7B61FF', '#A594FF'],
    ['#0A84FF', '#5AC8FA'],
    ['#FF9500', '#FFBF00'],
    ['#30D5C8', '#00D4FF'],
  ] as const;
  const colorIndex = parseInt(post.id.replace(/\D/g, '')) % bgColors.length;
  const colors = bgColors[colorIndex];

  return (
    <View style={styles.textCard}>
      <View style={styles.textHeader}>
        <Image source={{ uri: post.user.avatar }} style={styles.textAvatar} />
        <View style={styles.textUserInfo}>
          <Text style={styles.textUsername}>{post.user.name}</Text>
          <Text style={styles.textTime}>{timeAgo(post.createdAt)}</Text>
        </View>
      </View>
      <LinearGradient
        colors={[colors[0], colors[1]]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.textBody}
      >
        <Text style={styles.textContent}>{post.text}</Text>
      </LinearGradient>
      <View style={styles.textActions}>
        <TouchableOpacity onPress={() => onLike(post.id)} style={styles.textActionBtn}>
          <Heart size={18} color={post.isLiked ? Colors.primary : Colors.textSecondary} fill={post.isLiked ? Colors.primary : 'transparent'} />
          <Text style={[styles.textActionText, post.isLiked && { color: Colors.primary }]}>{formatNumber(post.likes)}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.textActionBtn} onPress={() => onComment(post)}>
          <MessageCircle size={18} color={Colors.textSecondary} />
          <Text style={styles.textActionText}>{formatNumber(post.comments)}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.textActionBtn} onPress={() => onShare(post)}>
          <Share2 size={18} color={post.isShared ? Colors.primary : Colors.textSecondary} />
          <Text style={[styles.textActionText, post.isShared && { color: Colors.primary }]}>{formatNumber(post.shares)}</Text>
        </TouchableOpacity>
        {post.coinsEarned > 0 && (
          <View style={styles.textCoinBadge}>
            <Coins size={12} color={Colors.gold} />
            <Text style={styles.textCoinText}>+{post.coinsEarned}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

function VideoPlayerOverlay({ post, onClose, onLike }: { post: StatusPost; onClose: () => void; onLike: (id: string) => void }) {
  const insets = useSafeAreaInsets();
  const [paused, setPaused] = useState<boolean>(false);
  const [buffering, setBuffering] = useState<boolean>(true);

  const player = useVideoPlayer({ uri: post.mediaUrl ?? '' }, p => {
    p.loop = true;
    p.play();
  });

  useEvent(player, 'onReadyToDisplay', () => setBuffering(false));
  useEvent(player, 'onBuffer', (isBuffering: boolean) => setBuffering(isBuffering));
  useEvent(player, 'onError', () => {
    onClose();
    Alert.alert('Error', 'Could not play this video.');
  });

  const togglePause = useCallback(() => {
    if (player.isPlaying) {
      player.pause();
      setPaused(true);
    } else {
      player.play();
      setPaused(false);
    }
  }, [player]);

  return (
    <Modal visible animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.playerContainer}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={togglePause}
        >
          <VideoView
            player={player}
            style={styles.playerVideo}
            resizeMode="contain"
          />
          {buffering && (
            <View style={styles.playerCenter} pointerEvents="none">
              <ActivityIndicator size="large" color="#FFF" />
            </View>
          )}
          {paused && !buffering && (
            <View style={styles.playerCenter} pointerEvents="none">
              <View style={styles.playerPlayBtn}>
                <Play size={30} color="#FFF" fill="#FFF" />
              </View>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.playerCloseBtn, { top: insets.top + 10 }]}
          onPress={onClose}
        >
          <X size={22} color="#FFF" />
        </TouchableOpacity>

        <View style={[styles.playerBottom, { paddingBottom: insets.bottom + 20 }]} pointerEvents="box-none">
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.75)']}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          <View style={styles.playerUserRow}>
            <Image source={{ uri: post.user.avatar }} style={styles.playerAvatar} />
            <Text style={styles.playerUsername} numberOfLines={1}>{post.user.name}</Text>
          </View>
          {post.caption ? (
            <Text style={styles.playerCaption} numberOfLines={3}>{post.caption}</Text>
          ) : null}
          <View style={styles.playerStats}>
            <TouchableOpacity onPress={() => onLike(post.id)} style={styles.playerStatItem}>
              <Heart
                size={20}
                color={post.isLiked ? Colors.primary : '#FFF'}
                fill={post.isLiked ? Colors.primary : 'transparent'}
              />
              <Text style={styles.playerStatText}>{formatNumber(post.likes)}</Text>
            </TouchableOpacity>
            <View style={styles.playerStatItem}>
              <Eye size={20} color="#FFF" />
              <Text style={styles.playerStatText}>{formatNumber(post.views)}</Text>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function CommentsModal({
  post,
  onClose,
  onCommentAdded,
}: {
  post: StatusPost;
  onClose: () => void;
  onCommentAdded: (postId: string, totalComments: number) => void;
}) {
  const insets = useSafeAreaInsets();
  const [comments, setComments] = useState<StatusComment[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [commentText, setCommentText] = useState<string>('');
  const [isSending, setIsSending] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    fetchStatusComments(post.id, { limit: 100 })
      .then(res => {
        if (!cancelled) setComments(res.items);
      })
      .catch(err => {
        console.log('[Status] Failed to load comments:', err);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [post.id]);

  const handleSend = useCallback(async () => {
    const text = commentText.trim();
    if (!text || isSending) return;

    setIsSending(true);
    try {
      const { postComments, ...comment } = await createStatusComment(post.id, text);
      setComments(prev => [comment, ...prev]);
      setCommentText('');
      onCommentAdded(post.id, postComments);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to post comment');
    } finally {
      setIsSending(false);
    }
  }, [commentText, isSending, post.id, onCommentAdded]);

  return (
    <Modal visible transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.modalOverlay}
      >
        <TouchableOpacity style={styles.commentsBackdrop} activeOpacity={1} onPress={onClose} />
        <View style={[styles.commentsCard, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]}>
          <View style={styles.commentsHeader}>
            <Text style={styles.modalTitle}>Comments ({formatNumber(post.comments)})</Text>
            <TouchableOpacity onPress={onClose} style={styles.commentsCloseBtn}>
              <X size={18} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {isLoading ? (
            <View style={styles.commentsLoading}>
              <ActivityIndicator size="small" color={Colors.primary} />
            </View>
          ) : comments.length === 0 ? (
            <View style={styles.commentsLoading}>
              <Text style={styles.commentsEmptyText}>No comments yet. Be the first!</Text>
            </View>
          ) : (
            <FlatList
              data={comments}
              keyExtractor={item => item.id}
              style={styles.commentsList}
              contentContainerStyle={styles.commentsListContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <View style={styles.commentRow}>
                  <Image source={{ uri: item.user.avatar }} style={styles.commentAvatar} />
                  <View style={styles.commentBody}>
                    <View style={styles.commentMeta}>
                      <Text style={styles.commentName} numberOfLines={1}>{item.user.name}</Text>
                      <Text style={styles.commentTime}>{timeAgo(item.createdAt)}</Text>
                    </View>
                    <Text style={styles.commentText}>{item.text}</Text>
                  </View>
                </View>
              )}
            />
          )}

          <View style={styles.commentInputRow}>
            <TextInput
              style={styles.commentInput}
              placeholder="Add a comment..."
              placeholderTextColor={Colors.textMuted}
              value={commentText}
              onChangeText={setCommentText}
              multiline
              maxLength={500}
            />
            <TouchableOpacity
              style={[styles.commentSendBtn, (!commentText.trim() || isSending) && styles.modalPostBtnDisabled]}
              onPress={() => { void handleSend(); }}
              disabled={!commentText.trim() || isSending}
            >
              {isSending ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Send size={18} color="#FFF" />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function buildShareMessage(post: StatusPost): string {
  const content = post.type === 'text' ? post.text : post.caption;
  return [
    `Check out ${post.user.name}'s status on Livon!`,
    content,
    post.mediaUrl,
  ]
    .filter(Boolean)
    .join('\n');
}

function ShareSheet({ post, onClose }: { post: StatusPost; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const message = buildShareMessage(post);

  const openUrl = useCallback(async (url: string, appName: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) {
        Alert.alert('Not Available', `${appName} is not installed on this device.`);
        return;
      }
      await Linking.openURL(url);
      onClose();
    } catch {
      Alert.alert('Error', `Could not open ${appName}.`);
    }
  }, [onClose]);

  const handleSystemShare = useCallback(async () => {
    try {
      await Share.share({ message });
      onClose();
    } catch {
      // user dismissed the native sheet — nothing to do
    }
  }, [message, onClose]);

  const encoded = encodeURIComponent(message);
  const options = [
    {
      key: 'whatsapp',
      label: 'WhatsApp',
      color: '#25D366',
      icon: <MessageCircle size={24} color="#FFF" />,
      onPress: () => { void openUrl(`whatsapp://send?text=${encoded}`, 'WhatsApp'); },
    },
    {
      key: 'telegram',
      label: 'Telegram',
      color: '#0088CC',
      icon: <Send size={24} color="#FFF" />,
      onPress: () => { void openUrl(`tg://msg?text=${encoded}`, 'Telegram'); },
    },
    {
      key: 'sms',
      label: 'Messages',
      color: '#34C759',
      icon: <MessageSquare size={24} color="#FFF" />,
      onPress: () => {
        void openUrl(Platform.OS === 'ios' ? `sms:&body=${encoded}` : `sms:?body=${encoded}`, 'Messages');
      },
    },
    {
      key: 'more',
      label: 'More',
      color: Colors.primary,
      icon: <Share2 size={24} color="#FFF" />,
      onPress: () => { void handleSystemShare(); },
    },
  ];

  return (
    <Modal visible transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <TouchableOpacity style={styles.commentsBackdrop} activeOpacity={1} onPress={onClose} />
        <View style={[styles.shareCard, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]}>
          <View style={styles.commentsHeader}>
            <Text style={styles.modalTitle}>Share to</Text>
            <TouchableOpacity onPress={onClose} style={styles.commentsCloseBtn}>
              <X size={18} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.shareOptionsRow}>
            {options.map(option => (
              <TouchableOpacity
                key={option.key}
                style={styles.shareOption}
                onPress={option.onPress}
                activeOpacity={0.8}
              >
                <View style={[styles.shareIconCircle, { backgroundColor: option.color }]}>
                  {option.icon}
                </View>
                <Text style={styles.shareOptionLabel}>{option.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

export default function StatusScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<StatusNavigation>();
  const { user: authUser } = useAuth();
  const [activeTab, setActiveTab] = useState<TabKey>('shorts');
  const [posts, setPosts] = useState<StatusPost[]>([]);
  const [stories, setStories] = useState<StatusStory[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isPosting, setIsPosting] = useState<boolean>(false);
  const [textModalVisible, setTextModalVisible] = useState<boolean>(false);
  const [statusText, setStatusText] = useState<string>('');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [commentPostId, setCommentPostId] = useState<string | null>(null);
  const [sharePostId, setSharePostId] = useState<string | null>(null);
  const tabIndicatorAnim = useRef(new Animated.Value(0)).current;
  const headerOpacity = useRef(new Animated.Value(0)).current;

  const totalCoinsEarned = posts.reduce((sum, p) => sum + p.coinsEarned, 0);

  const loadData = useCallback(async () => {
    try {
      const [postsRes, storiesRes] = await Promise.all([
        fetchStatusPosts({ limit: 100 }),
        fetchStatusStories(),
      ]);
      setPosts(postsRes.items);
      setStories(storiesRes);
    } catch (err) {
      console.log('[Status] Failed to load:', err);
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to load status posts');
    }
  }, []);

  useEffect(() => {
    loadData().finally(() => setIsLoading(false));
  }, [loadData]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await loadData();
    setIsRefreshing(false);
  }, [loadData]);

  useEffect(() => {
    Animated.timing(headerOpacity, {
      toValue: 1,
      duration: 400,
      useNativeDriver: true,
    }).start();
  }, [headerOpacity]);

  const handleTabChange = useCallback((tab: TabKey) => {
    const tabIndex = TABS.findIndex(t => t.key === tab);
    Animated.spring(tabIndicatorAnim, {
      toValue: tabIndex,
      useNativeDriver: true,
      friction: 8,
    }).start();
    setActiveTab(tab);
  }, [tabIndicatorAnim]);

  const handleLike = useCallback((postId: string) => {
    // Optimistic update so the heart responds instantly
    setPosts(prev => prev.map(p => {
      if (p.id === postId) {
        const newLikes = p.isLiked ? Math.max(0, p.likes - 1) : p.likes + 1;
        const newCoinsEarned = Math.floor(newLikes / 1000) * COINS_PER_1000_LIKES;
        return { ...p, isLiked: !p.isLiked, likes: newLikes, coinsEarned: newCoinsEarned };
      }
      return p;
    }));

    likeStatusPost(postId)
      .then(updated => {
        setPosts(prev => prev.map(p => (p.id === postId ? updated : p)));
      })
      .catch(err => {
        // Revert the optimistic toggle on failure
        setPosts(prev => prev.map(p => {
          if (p.id === postId) {
            const newLikes = p.isLiked ? Math.max(0, p.likes - 1) : p.likes + 1;
            const newCoinsEarned = Math.floor(newLikes / 1000) * COINS_PER_1000_LIKES;
            return { ...p, isLiked: !p.isLiked, likes: newLikes, coinsEarned: newCoinsEarned };
          }
          return p;
        }));
        Alert.alert('Error', err instanceof Error ? err.message : 'Failed to like post');
      });
  }, []);

  const handleOpenComments = useCallback((post: StatusPost) => {
    setCommentPostId(post.id);
  }, []);

  const handleCommentAdded = useCallback((postId: string, totalComments: number) => {
    setPosts(prev => prev.map(p => (p.id === postId ? { ...p, comments: totalComments } : p)));
  }, []);

  const handleShare = useCallback((post: StatusPost) => {
    // Open the sheet right away; recording the share happens in the background.
    setSharePostId(post.id);
    shareStatusPost(post.id)
      .then(({ shares, isShared }) => {
        setPosts(prev => prev.map(p => (p.id === post.id ? { ...p, shares, isShared } : p)));
      })
      .catch(err => {
        console.log('[Status] Failed to record share:', err);
      });
  }, []);

  const handlePlayShort = useCallback((post: StatusPost) => {
    if (!post.mediaUrl) {
      Alert.alert('Error', 'This video is unavailable.');
      return;
    }
    setPlayingId(post.id);
    void recordStatusView(post.id);
    setPosts(prev => prev.map(p => (p.id === post.id ? { ...p, views: p.views + 1 } : p)));
  }, []);

  const addCreatedPost = useCallback((post: StatusPost, tab: TabKey) => {
    setPosts(prev => [post, ...prev]);
    handleTabChange(tab);
  }, [handleTabChange]);

  const handleCreateMedia = useCallback(async (kind: 'photo' | 'video') => {
    const granted = await requestGalleryPermission(kind);
    if (!granted) {
      Alert.alert(
        'Permission Required',
        'Media library access is needed to post a status. Please enable it in Settings.',
      );
      return;
    }

    const result = await launchImageLibrary(
      kind === 'video'
        ? { mediaType: 'video', videoQuality: 'medium', selectionLimit: 1 }
        : { mediaType: 'photo', maxWidth: 1440, maxHeight: 1920, quality: 0.8 as const, selectionLimit: 1 },
    );
    if (result.didCancel) return;
    if (result.errorCode) {
      Alert.alert('Error', result.errorMessage ?? 'Could not open your media library.');
      return;
    }
    const asset = result.assets?.[0];
    if (!asset?.uri) return;

    setIsPosting(true);
    try {
      const { mediaUrl, publicId, thumbnailUrl } = await uploadStatusMedia(asset.uri, kind);
      const post = await createStatusPost({
        type: kind,
        mediaUrl,
        mediaPublicId: publicId,
        ...(thumbnailUrl ? { thumbnailUrl } : {}),
        ...(kind === 'video' && asset.duration ? { duration: Math.round(asset.duration) } : {}),
      });
      addCreatedPost(post, kind === 'video' ? 'shorts' : 'photos');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to create status');
    } finally {
      setIsPosting(false);
    }
  }, [addCreatedPost]);

  const handleSubmitTextStatus = useCallback(async () => {
    const text = statusText.trim();
    if (!text) return;

    setIsPosting(true);
    try {
      const post = await createStatusPost({ type: 'text', text });
      setTextModalVisible(false);
      setStatusText('');
      addCreatedPost(post, 'status');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to create status');
    } finally {
      setIsPosting(false);
    }
  }, [statusText, addCreatedPost]);

  const handleCreateStatus = useCallback(() => {
    Alert.alert(
      'Create Status',
      'What would you like to post?',
      [
        { text: 'Video Short', onPress: () => { void handleCreateMedia('video'); } },
        { text: 'Photo', onPress: () => { void handleCreateMedia('photo'); } },
        { text: 'Text Status', onPress: () => setTextModalVisible(true) },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  }, [handleCreateMedia]);

  const videoShorts = posts.filter(p => p.type === 'video');
  // Derived from posts so likes/views in the player stay in sync with the grid.
  const playingPost = playingId ? posts.find(p => p.id === playingId) ?? null : null;
  const commentPost = commentPostId ? posts.find(p => p.id === commentPostId) ?? null : null;
  const sharePost = sharePostId ? posts.find(p => p.id === sharePostId) ?? null : null;
  const photoShorts = posts.filter(p => p.type === 'photo');
  const textStatuses = posts.filter(p => p.type === 'text');

  const refreshControl = (
    <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor={Colors.primary} />
  );

  const renderShortsGrid = useCallback(() => (
    <FlatList
      key="shorts-grid"
      data={videoShorts}
      numColumns={2}
      keyExtractor={item => item.id}
      contentContainerStyle={styles.gridContent}
      columnWrapperStyle={styles.gridRow}
      showsVerticalScrollIndicator={false}
      refreshControl={refreshControl}
      ListHeaderComponent={() => (
        <View style={styles.sectionHeader}>
          <View style={styles.sectionHeaderLeft}>
            <Flame size={18} color={Colors.primary} />
            <Text style={styles.sectionTitle}>Trending Shorts</Text>
          </View>
          <Text style={styles.sectionCount}>{videoShorts.length} videos</Text>
        </View>
      )}
      renderItem={({ item }) => (
        <VideoShortCard post={item} onLike={handleLike} onPlay={handlePlayShort} />
      )}
    />
  ), [videoShorts, handleLike, handlePlayShort, refreshControl]);

  const renderPhotos = useCallback(() => (
    <FlatList
      key="photos-list"
      data={photoShorts}
      keyExtractor={item => item.id}
      contentContainerStyle={styles.photoListContent}
      showsVerticalScrollIndicator={false}
      refreshControl={refreshControl}
      ListHeaderComponent={() => (
        <View style={styles.sectionHeader}>
          <View style={styles.sectionHeaderLeft}>
            <ImageIcon size={18} color={Colors.cyan} />
            <Text style={styles.sectionTitle}>Photo Feed</Text>
          </View>
          <Text style={styles.sectionCount}>{photoShorts.length} photos</Text>
        </View>
      )}
      renderItem={({ item }) => (
        <PhotoCard post={item} onLike={handleLike} onComment={handleOpenComments} onShare={handleShare} />
      )}
    />
  ), [photoShorts, handleLike, handleOpenComments, handleShare, refreshControl]);

  const renderStatuses = useCallback(() => (
    <FlatList
      key="status-list"
      data={textStatuses}
      keyExtractor={item => item.id}
      contentContainerStyle={styles.statusListContent}
      showsVerticalScrollIndicator={false}
      refreshControl={refreshControl}
      ListHeaderComponent={() => (
        <View style={styles.sectionHeader}>
          <View style={styles.sectionHeaderLeft}>
            <Type size={18} color={Colors.secondary} />
            <Text style={styles.sectionTitle}>Text Updates</Text>
          </View>
          <Text style={styles.sectionCount}>{textStatuses.length} posts</Text>
        </View>
      )}
      renderItem={({ item }) => (
        <TextStatusCard post={item} onLike={handleLike} onComment={handleOpenComments} onShare={handleShare} />
      )}
    />
  ), [textStatuses, handleLike, handleOpenComments, handleShare, refreshControl]);

  const tabWidth = (width - 32) / TABS.length;
  const indicatorTranslateX = tabIndicatorAnim.interpolate({
    inputRange: [0, 1, 2],
    outputRange: [0, tabWidth, tabWidth * 2],
  });

  return (
    <FeatureGate featureId="status_posts" featureName="Status Posts">
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" />

      <Animated.View style={[styles.header, { opacity: headerOpacity }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Status</Text>
        <View style={styles.headerRight}>
          <View style={styles.coinDisplay}>
            <Coins size={14} color={Colors.gold} />
            <Text style={styles.coinDisplayText}>{totalCoinsEarned}</Text>
          </View>
          <TouchableOpacity onPress={handleCreateStatus} style={styles.createBtn}>
            <Plus size={18} color="#FFF" />
          </TouchableOpacity>
        </View>
      </Animated.View>

      <View style={styles.earningsBanner}>
        <LinearGradient
          colors={['#1B1B32', '#252548']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.earningsBannerInner}
        >
          <View style={styles.earningsLeft}>
            <Award size={20} color={Colors.gold} />
            <View>
              <Text style={styles.earningsLabel}>Earn Coins</Text>
              <Text style={styles.earningsRule}>
                <Text style={{ color: Colors.gold, fontWeight: '800' as const }}>{COINS_PER_1000_LIKES} coins</Text> per 1,000 likes
              </Text>
            </View>
          </View>
          <View style={styles.earningsRight}>
            <TrendingUp size={14} color={Colors.success} />
            <Text style={styles.earningsTotal}>{totalCoinsEarned} earned</Text>
          </View>
        </LinearGradient>
      </View>

      <View style={styles.storiesSection}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.storiesList}>
          <TouchableOpacity style={styles.storyItem} onPress={handleCreateStatus} activeOpacity={0.8}>
            <View style={styles.addStoryRing}>
              <Image
                source={{
                  uri:
                    authUser?.avatar ||
                    `https://ui-avatars.com/api/?name=${encodeURIComponent(authUser?.name ?? 'Me')}`,
                }}
                style={styles.storyAvatar}
              />
              <View style={styles.addStoryBadge}>
                <Plus size={10} color="#FFF" />
              </View>
            </View>
            <Text style={styles.storyName}>My Status</Text>
          </TouchableOpacity>
          {stories.map(story => (
            <StoryCircle
              key={story.id}
              user={story.user}
              hasUnviewed={story.hasUnviewed}
              onPress={() => {}}
            />
          ))}
        </ScrollView>
      </View>

      <View style={styles.tabContainer}>
        <View style={styles.tabBar}>
          <Animated.View
            style={[
              styles.tabIndicator,
              { width: tabWidth - 8, transform: [{ translateX: Animated.add(indicatorTranslateX, new Animated.Value(4)) }] },
            ]}
          />
          {TABS.map(tab => (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tabItem, { width: tabWidth }]}
              onPress={() => handleTabChange(tab.key)}
              activeOpacity={0.7}
            >
              {tab.icon}
              <Text style={[styles.tabText, activeTab === tab.key && styles.tabTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.content}>
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={Colors.primary} />
          </View>
        ) : (
          <>
            {activeTab === 'shorts' && renderShortsGrid()}
            {activeTab === 'photos' && renderPhotos()}
            {activeTab === 'status' && renderStatuses()}
          </>
        )}
      </View>

      <Modal
        visible={textModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setTextModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior="padding"
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Text Status</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="What's on your mind?"
              placeholderTextColor={Colors.textMuted}
              value={statusText}
              onChangeText={setStatusText}
              multiline
              maxLength={500}
              autoFocus
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => {
                  setTextModalVisible(false);
                  setStatusText('');
                }}
                disabled={isPosting}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalPostBtn, (!statusText.trim() || isPosting) && styles.modalPostBtnDisabled]}
                onPress={() => { void handleSubmitTextStatus(); }}
                disabled={!statusText.trim() || isPosting}
              >
                {isPosting ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <Text style={styles.modalPostText}>Post</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {isPosting && !textModalVisible && (
        <View style={styles.postingOverlay}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.postingText}>Posting your status...</Text>
        </View>
      )}

      {playingPost && (
        <VideoPlayerOverlay
          post={playingPost}
          onClose={() => setPlayingId(null)}
          onLike={handleLike}
        />
      )}

      {commentPost && (
        <CommentsModal
          post={commentPost}
          onClose={() => setCommentPostId(null)}
          onCommentAdded={handleCommentAdded}
        />
      )}

      {sharePost && (
        <ShareSheet
          post={sharePost}
          onClose={() => setSharePostId(null)}
        />
      )}
    </View>
    </FeatureGate>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.darkCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800' as const,
    color: Colors.text,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  coinDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.darkCard,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
  },
  coinDisplayText: {
    color: Colors.gold,
    fontSize: 13,
    fontWeight: '700' as const,
  },
  createBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  earningsBanner: {
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  earningsBannerInner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.15)',
  },
  earningsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  earningsLabel: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: '700' as const,
  },
  earningsRule: {
    color: Colors.textSecondary,
    fontSize: 11,
    marginTop: 1,
  },
  earningsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  earningsTotal: {
    color: Colors.success,
    fontSize: 12,
    fontWeight: '700' as const,
  },
  storiesSection: {
    marginBottom: 12,
  },
  storiesList: {
    paddingHorizontal: 16,
    gap: 12,
  },
  storyItem: {
    alignItems: 'center',
    width: 64,
    gap: 4,
  },
  storyRing: {
    width: 58,
    height: 58,
    borderRadius: 29,
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyRingActive: {
    borderWidth: 2.5,
    borderColor: Colors.primary,
  },
  storyRingSeen: {
    borderWidth: 2,
    borderColor: Colors.darkBorder,
  },
  storyAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  storyName: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: '500' as const,
  },
  addStoryRing: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 2,
    borderColor: Colors.primary,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
  },
  addStoryBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.dark,
  },
  tabContainer: {
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: Colors.darkCard,
    borderRadius: 12,
    padding: 4,
    position: 'relative',
  },
  tabIndicator: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    borderRadius: 10,
    backgroundColor: Colors.darkSurface,
  },
  tabItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    gap: 6,
    zIndex: 1,
  },
  tabText: {
    color: Colors.textMuted,
    fontSize: 13,
    fontWeight: '600' as const,
  },
  tabTextActive: {
    color: Colors.text,
    fontWeight: '700' as const,
  },
  content: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '700' as const,
  },
  sectionCount: {
    color: Colors.textMuted,
    fontSize: 12,
  },
  gridContent: {
    paddingHorizontal: 16,
    paddingBottom: 100,
  },
  gridRow: {
    gap: 12,
    marginBottom: 12,
  },
  shortCard: {
    width: CARD_WIDTH,
    height: CARD_WIDTH * 1.5,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: Colors.darkCard,
  },
  shortImage: {
    width: '100%',
    height: '100%',
  },
  shortGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '55%',
  },
  shortPlayOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  durationBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  durationText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '600' as const,
  },
  shortBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 10,
  },
  shortUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  shortAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  shortUsername: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700' as const,
    flex: 1,
  },
  shortCaption: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 11,
    lineHeight: 15,
    marginBottom: 6,
  },
  shortStats: {
    flexDirection: 'row',
    gap: 12,
  },
  shortStatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  shortStatText: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 11,
    fontWeight: '600' as const,
  },
  coinBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  coinBadgeText: {
    color: Colors.gold,
    fontSize: 10,
    fontWeight: '700' as const,
  },
  photoListContent: {
    paddingHorizontal: 16,
    paddingBottom: 100,
  },
  photoCard: {
    backgroundColor: Colors.darkCard,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
  },
  photoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 10,
  },
  photoAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  photoUserInfo: {
    flex: 1,
  },
  photoUsername: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '700' as const,
  },
  photoTime: {
    color: Colors.textMuted,
    fontSize: 11,
  },
  photoImage: {
    width: '100%',
    aspectRatio: 0.75,
  },
  photoCaption: {
    color: Colors.text,
    fontSize: 13,
    lineHeight: 18,
    padding: 12,
    paddingBottom: 8,
  },
  photoActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  photoActionsLeft: {
    flexDirection: 'row',
    gap: 16,
  },
  photoActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  photoActionText: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '600' as const,
  },
  photoEarnings: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginHorizontal: 12,
    marginBottom: 8,
    backgroundColor: 'rgba(255,215,0,0.08)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  photoEarningsText: {
    color: Colors.gold,
    fontSize: 12,
    fontWeight: '600' as const,
  },
  photoViewCount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  photoViewText: {
    color: Colors.textMuted,
    fontSize: 11,
  },
  statusListContent: {
    paddingHorizontal: 16,
    paddingBottom: 100,
  },
  textCard: {
    backgroundColor: Colors.darkCard,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 14,
  },
  textHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 10,
  },
  textAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  textUserInfo: {
    flex: 1,
  },
  textUsername: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '700' as const,
  },
  textTime: {
    color: Colors.textMuted,
    fontSize: 11,
  },
  textBody: {
    paddingHorizontal: 20,
    paddingVertical: 28,
    minHeight: 120,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textContent: {
    color: '#FFF',
    fontSize: 17,
    fontWeight: '700' as const,
    textAlign: 'center',
    lineHeight: 24,
    textShadowColor: 'rgba(0,0,0,0.3)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  textActions: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 16,
  },
  textActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  textActionText: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '600' as const,
  },
  textCoinBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginLeft: 'auto',
    backgroundColor: 'rgba(255,215,0,0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  textCoinText: {
    color: Colors.gold,
    fontSize: 11,
    fontWeight: '700' as const,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: Colors.darkCard,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 32,
  },
  modalTitle: {
    color: Colors.text,
    fontSize: 17,
    fontWeight: '800' as const,
    marginBottom: 12,
  },
  modalInput: {
    backgroundColor: Colors.darkSurface,
    borderRadius: 12,
    padding: 14,
    color: Colors.text,
    fontSize: 15,
    minHeight: 110,
    textAlignVertical: 'top',
    marginBottom: 16,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  modalCancelBtn: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: Colors.darkSurface,
  },
  modalCancelText: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '600' as const,
  },
  modalPostBtn: {
    paddingHorizontal: 26,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    minWidth: 86,
    alignItems: 'center',
  },
  modalPostBtnDisabled: {
    opacity: 0.5,
  },
  modalPostText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700' as const,
  },
  commentsBackdrop: {
    flex: 1,
  },
  commentsCard: {
    backgroundColor: Colors.darkCard,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '75%',
  },
  commentsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  commentsCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Colors.darkSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  commentsLoading: {
    paddingVertical: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  commentsEmptyText: {
    color: Colors.textMuted,
    fontSize: 13,
  },
  commentsList: {
    flexGrow: 0,
    flexShrink: 1,
  },
  commentsListContent: {
    paddingVertical: 8,
    gap: 14,
  },
  commentRow: {
    flexDirection: 'row',
    gap: 10,
  },
  commentAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  commentBody: {
    flex: 1,
    backgroundColor: Colors.darkSurface,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  commentMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 2,
  },
  commentName: {
    color: Colors.text,
    fontSize: 12,
    fontWeight: '700' as const,
    flexShrink: 1,
  },
  commentTime: {
    color: Colors.textMuted,
    fontSize: 10,
  },
  commentText: {
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  commentInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    marginTop: 12,
  },
  commentInput: {
    flex: 1,
    backgroundColor: Colors.darkSurface,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: Colors.text,
    fontSize: 14,
    maxHeight: 100,
  },
  commentSendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareCard: {
    backgroundColor: Colors.darkCard,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
  },
  shareOptionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 18,
  },
  shareOption: {
    alignItems: 'center',
    gap: 8,
    width: 70,
  },
  shareIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareOptionLabel: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '600' as const,
  },
  postingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  postingText: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '600' as const,
  },
  playerContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
  playerVideo: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  playerCenter: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerPlayBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerCloseBtn: {
    position: 'absolute',
    right: 16,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 40,
  },
  playerUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  playerAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
  },
  playerUsername: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700' as const,
    flex: 1,
  },
  playerCaption: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 10,
  },
  playerStats: {
    flexDirection: 'row',
    gap: 20,
  },
  playerStatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  playerStatText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600' as const,
  },
});
