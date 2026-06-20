import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, ScrollView, Image, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'react-native-linear-gradient';
import { X, Gift, UserPlus, MessageCircle, Crown, Heart, Shield, Mic, MicOff, UserX } from 'lucide-react-native';
import Colors from '../constants/colors';
import { User } from '../types';
import LevelBadge from '../components/LevelBadge';
import AvatarWithFrame from '../components/AvatarWithFrame';
import { mockGiftStats, mockUserGiftHistory } from '../mocks/data';
import { fetchUserProfile, mapApiUserToUser } from '../lib/api';

function isMongoObjectId(id: string): boolean {
  return /^[a-f\d]{24}$/i.test(id);
}

interface UserProfilePopupProps {
  visible: boolean;
  user: User | null;
  currentUserId?: string;
  onClose: () => void;
  onSendGift: (user: User) => void;
  onFollow?: (user: User) => void;
  onMessage?: (user: User) => void;
  onModerate?: (user: User) => void;
  onKickUser?: (user: User) => void;
  onToggleMute?: (user: User) => void;
  isMutedByHost?: boolean;
}

function UserProfilePopup({ visible, user, currentUserId, onClose, onSendGift, onFollow, onMessage, onModerate, onKickUser, onToggleMute, isMutedByHost }: UserProfilePopupProps) {
  const [loadedProfile, setLoadedProfile] = useState<User | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible || !user?.id) {
      setLoadedProfile(null);
      setProfileError(null);
      setProfileLoading(false);
      return;
    }

    let cancelled = false;
    setProfileLoading(true);
    setProfileError(null);

    if (!isMongoObjectId(user.id)) {
      setLoadedProfile(null);
      setProfileLoading(false);
      return () => {
        cancelled = true;
      };
    }

    setLoadedProfile(null);

    void fetchUserProfile(user.id)
      .then((apiUser) => {
        if (cancelled) return;
        setLoadedProfile(mapApiUserToUser(apiUser));
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : 'Failed to load profile';
        setProfileError(message);
      })
      .finally(() => {
        if (!cancelled) setProfileLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [visible, user?.id]);

  const displayUser = loadedProfile ?? user;

  const formatStat = useCallback((value: number): string => {
    if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
    if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
    return String(value);
  }, []);

  const handleGift = useCallback(() => {
    if (!displayUser) return;
    onSendGift(displayUser);
  }, [displayUser, onSendGift]);

  const handleFollow = useCallback(() => {
    if (!displayUser) return;
    onFollow?.(displayUser);
  }, [displayUser, onFollow]);

  const handleMessage = useCallback(() => {
    if (!displayUser) return;
    onMessage?.(displayUser);
  }, [displayUser, onMessage]);

  const handleModerate = useCallback(() => {
    if (!displayUser) return;
    onModerate?.(displayUser);
  }, [displayUser, onModerate]);

  const handleToggleMute = useCallback(() => {
    if (!displayUser) return;
    onToggleMute?.(displayUser);
  }, [displayUser, onToggleMute]);

  const handleKick = useCallback(() => {
    if (!displayUser) return;
    onKickUser?.(displayUser);
  }, [displayUser, onKickUser]);

  if (!user) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <TouchableOpacity style={styles.backdropDismiss} onPress={onClose} activeOpacity={1} />
        <View style={styles.popup} onStartShouldSetResponder={() => true}>
          <LinearGradient
            colors={['#1B1040', '#141428']}
            style={styles.popupGradient}
          >
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <X size={16} color={Colors.textMuted} />
            </TouchableOpacity>

            <View style={styles.avatarSection}>
              <View style={styles.avatarFrameWrap}>
                <AvatarWithFrame
                  uri={displayUser.avatar}
                  size={80}
                  isCurrentUser={displayUser.id === currentUserId}
                  frameSvgaUrl={displayUser.frameUrl}
                  frameColors={displayUser.frameUrl ? ['#FF2D55', '#FF6B8A'] as const : undefined}
                />
                {profileLoading ? (
                  <View style={styles.avatarLoadingOverlay}>
                    <ActivityIndicator size="small" color="#FFF" />
                  </View>
                ) : null}
                {displayUser.isVip && (
                  <View style={styles.vipBadge}>
                    <Crown size={10} color="#000" fill="#FFD700" />
                  </View>
                )}
              </View>
              <Text style={styles.userName}>{displayUser.name}</Text>
              <View style={styles.badgeRow}>
                <LevelBadge level={displayUser.level} size="small" />
                {displayUser.isVip && (
                  <View style={styles.vipTag}>
                    <Text style={styles.vipTagText}>VIP {displayUser.vipLevel}</Text>
                  </View>
                )}
                <View style={styles.genderBadge}>
                  <Text style={styles.genderText}>
                    {displayUser.gender === 'male' ? '♂' : '♀'}
                  </Text>
                </View>
              </View>
            </View>

            {profileError ? (
              <Text style={styles.profileError}>{profileError}</Text>
            ) : null}

            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{formatStat(displayUser.followers)}</Text>
                <Text style={styles.statLabel}>Followers</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{formatStat(displayUser.following)}</Text>
                <Text style={styles.statLabel}>Following</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{formatStat(displayUser.friends)}</Text>
                <Text style={styles.statLabel}>Friends</Text>
              </View>
            </View>

            {displayUser.bio ? (
              <Text style={styles.bio} numberOfLines={2}>{displayUser.bio}</Text>
            ) : null}

            <View style={styles.giftStatsRow}>
              <View style={styles.giftStatCard}>
                <Text style={styles.giftStatEmoji}>🎁</Text>
                <View>
                  <Text style={styles.giftStatValue}>{mockGiftStats.weekSent.toLocaleString()}</Text>
                  <Text style={styles.giftStatLabel}>Week Sent</Text>
                </View>
              </View>
              <View style={styles.giftStatCard}>
                <Text style={styles.giftStatEmoji}>💝</Text>
                <View>
                  <Text style={[styles.giftStatValue, { color: '#34C759' }]}>{mockGiftStats.weekReceived.toLocaleString()}</Text>
                  <Text style={styles.giftStatLabel}>Week Recv</Text>
                </View>
              </View>
              <View style={styles.giftStatCard}>
                <Text style={styles.giftStatEmoji}>🏆</Text>
                <View>
                  <Text style={[styles.giftStatValue, { color: '#FFD700' }]}>{mockGiftStats.monthReceived.toLocaleString()}</Text>
                  <Text style={styles.giftStatLabel}>Month Recv</Text>
                </View>
              </View>
            </View>

            <View style={styles.topGiftersSection}>
              <View style={styles.topGiftersHeader}>
                <Gift size={13} color="#FF2D55" />
                <Text style={styles.topGiftersTitle}>Recent Gifters</Text>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.giftersList}>
                {mockUserGiftHistory.slice(0, 5).map((item, idx) => (
                  <View key={item.senderId + idx} style={styles.gifterItem}>
                    <View style={styles.gifterAvatarWrap}>
                      <Image source={{ uri: item.senderAvatar }} style={styles.gifterAvatar} />
                      <View style={styles.gifterRankBadge}>
                        <Text style={styles.gifterRankText}>{idx + 1}</Text>
                      </View>
                    </View>
                    <Text style={styles.gifterName} numberOfLines={1}>{item.senderName.split(' ')[0]}</Text>
                    <View style={styles.gifterGiftRow}>
                      <Text style={styles.gifterGiftIcon}>{item.giftIcon}</Text>
                      <Text style={styles.gifterGiftCount}>x{item.giftCount}</Text>
                    </View>
                    <Text style={styles.gifterValue}>{item.totalValue.toLocaleString()}</Text>
                  </View>
                ))}
              </ScrollView>
            </View>

            <View style={styles.actionRow}>
              <TouchableOpacity style={styles.actionBtn} onPress={handleFollow}>
                <LinearGradient colors={['#FF2D55', '#FF6B8A']} style={styles.actionBtnGrad}>
                  <UserPlus size={18} color="#FFF" />
                </LinearGradient>
                <Text style={styles.actionLabel}>Follow</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionBtn} onPress={handleGift}>
                <LinearGradient colors={['#FFD700', '#FF9500']} style={styles.actionBtnGrad}>
                  <Gift size={18} color="#FFF" />
                </LinearGradient>
                <Text style={styles.actionLabel}>Gift</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionBtn} onPress={handleMessage}>
                <LinearGradient colors={['#7B61FF', '#A594FF']} style={styles.actionBtnGrad}>
                  <MessageCircle size={18} color="#FFF" />
                </LinearGradient>
                <Text style={styles.actionLabel}>Message</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionBtn}>
                <LinearGradient colors={['#FF2D78', '#FF6B8A']} style={styles.actionBtnGrad}>
                  <Heart size={18} color="#FFF" />
                </LinearGradient>
                <Text style={styles.actionLabel}>Like</Text>
              </TouchableOpacity>
              {onToggleMute && (
                <TouchableOpacity style={styles.actionBtn} onPress={handleToggleMute}>
                  <LinearGradient
                    colors={isMutedByHost ? ['#FF3B30', '#FF6B6B'] : ['#34C759', '#4CD964']}
                    style={styles.actionBtnGrad}
                  >
                    {isMutedByHost ? <MicOff size={18} color="#FFF" /> : <Mic size={18} color="#FFF" />}
                  </LinearGradient>
                  <Text style={styles.actionLabel}>{isMutedByHost ? 'Unmute' : 'Mute'}</Text>
                </TouchableOpacity>
              )}
              {onKickUser && displayUser.id !== currentUserId && (
                <TouchableOpacity style={styles.actionBtn} onPress={handleKick}>
                  <LinearGradient colors={['#FF9500', '#FF3B30']} style={styles.actionBtnGrad}>
                    <UserX size={18} color="#FFF" />
                  </LinearGradient>
                  <Text style={styles.actionLabel}>Remove</Text>
                </TouchableOpacity>
              )}
              {onModerate && (
                <TouchableOpacity style={styles.actionBtn} onPress={handleModerate}>
                  <LinearGradient colors={['#5AC8FA', '#0A84FF']} style={styles.actionBtnGrad}>
                    <Shield size={18} color="#FFF" />
                  </LinearGradient>
                  <Text style={styles.actionLabel}>Moderate</Text>
                </TouchableOpacity>
              )}
            </View>
          </LinearGradient>
        </View>
      </View>
    </Modal>
  );
}

export default React.memo(UserProfilePopup);

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  backdropDismiss: {
    ...StyleSheet.absoluteFillObject,
  },
  popup: {
    width: '85%',
    maxWidth: 340,
    borderRadius: 22,
    overflow: 'hidden',
    zIndex: 2,
  },
  popupGradient: {
    padding: 20,
    alignItems: 'center',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  closeBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  loadingWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    gap: 12,
    width: '100%',
  },
  loadingText: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '600' as const,
  },
  profileError: {
    color: '#FF6B6B',
    fontSize: 11,
    textAlign: 'center',
    marginBottom: 10,
    paddingHorizontal: 8,
  },
  avatarSection: {
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  avatarFrameWrap: {
    position: 'relative',
  },
  avatarLoadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 40,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vipBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFD700',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#141428',
  },
  userName: {
    fontSize: 20,
    fontWeight: '800' as const,
    color: Colors.text,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },

  vipTag: {
    backgroundColor: '#FFD70030',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  vipTagText: {
    color: '#FFD700',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  genderBadge: {
    backgroundColor: '#0A84FF30',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  genderText: {
    color: '#5AC8FA',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 14,
    paddingVertical: 14,
    width: '100%',
    marginBottom: 12,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '800' as const,
  },
  statLabel: {
    color: Colors.textMuted,
    fontSize: 10,
  },
  statDivider: {
    width: 0.5,
    height: '80%',
    backgroundColor: Colors.darkBorder,
    alignSelf: 'center',
  },
  bio: {
    color: Colors.textSecondary,
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 14,
    paddingHorizontal: 10,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 16,
    width: '100%',
    justifyContent: 'center',
  },
  actionBtn: {
    alignItems: 'center',
    gap: 6,
  },
  actionBtnGrad: {
    width: 50,
    height: 50,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: '600' as const,
  },
  giftStatsRow: {
    flexDirection: 'row',
    gap: 6,
    width: '100%',
    marginBottom: 10,
  },
  giftStatCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderWidth: 0.5,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  giftStatEmoji: {
    fontSize: 14,
  },
  giftStatValue: {
    color: '#FF2D55',
    fontSize: 12,
    fontWeight: '800' as const,
  },
  giftStatLabel: {
    color: Colors.textMuted,
    fontSize: 8,
    fontWeight: '500' as const,
  },
  topGiftersSection: {
    width: '100%',
    marginBottom: 14,
  },
  topGiftersHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 8,
  },
  topGiftersTitle: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '700' as const,
  },
  giftersList: {
    flexDirection: 'row',
  },
  gifterItem: {
    alignItems: 'center',
    width: 56,
    marginRight: 8,
  },
  gifterAvatarWrap: {
    position: 'relative',
    marginBottom: 3,
  },
  gifterAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.5,
    borderColor: '#FF2D55',
  },
  gifterRankBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#FFD700',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#141428',
  },
  gifterRankText: {
    color: '#000',
    fontSize: 8,
    fontWeight: '900' as const,
  },
  gifterName: {
    color: Colors.text,
    fontSize: 9,
    fontWeight: '600' as const,
  },
  gifterGiftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
  },
  gifterGiftIcon: {
    fontSize: 10,
  },
  gifterGiftCount: {
    color: Colors.textMuted,
    fontSize: 8,
    fontWeight: '600' as const,
  },
  gifterValue: {
    color: '#FFD700',
    fontSize: 8,
    fontWeight: '800' as const,
  },
});
