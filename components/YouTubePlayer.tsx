import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput, Modal,
  Animated, Linking, Platform, ActivityIndicator, ScrollView,
} from 'react-native';
import { LinearGradient } from 'react-native-linear-gradient';
import { X, Play, ExternalLink, Youtube, Link2, ChevronDown, Radio, Eye, EyeOff, Users, Shield } from 'lucide-react-native';
import Colors from '../constants/colors';

type UserRole = 'host' | 'admin' | 'guest';

interface YouTubePlayerProps {
  visible: boolean;
  onClose: () => void;
  role?: UserRole;
  activeVideoId?: string | null;
  onVideoChange?: (videoId: string | null) => void;
}

function extractYouTubeId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/live\/)([a-zA-Z0-9_-]{11})/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match?.[1]) return match[1];
  }
  return null;
}

function isLikelyLiveUrl(url: string): boolean {
  const livePatterns = [
    /youtube\.com\/live\//i,
    /youtube\.com\/watch\?v=.*[&?]live/i,
    /youtu\.be\//i,
    /youtube\.com\/watch\?v=/i,
  ];
  return livePatterns.some(p => p.test(url));
}

const SAMPLE_LIVE_STREAMS = [
  { id: 'jfKfPfyJRdk', title: 'lofi hip hop radio - beats to relax/study to', tag: 'LIVE' },
  { id: '4xDzrJKXOOY', title: 'Tropical Fish Ambiance - Live Aquarium', tag: 'LIVE' },
  { id: 'DWcJFNfaw9c', title: 'NASA Live: Earth from Space', tag: 'LIVE' },
];

export default function YouTubePlayer({ visible, onClose, role = 'host', activeVideoId: externalVideoId, onVideoChange }: YouTubePlayerProps) {
  const [urlInput, setUrlInput] = useState<string>('');
  const [internalVideoId, setInternalVideoId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const slideAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const isHost = role === 'host' || role === 'admin';
  const activeVideoId = externalVideoId !== undefined ? externalVideoId : internalVideoId;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(slideAnim, { toValue: 1, friction: 8, tension: 65, useNativeDriver: true }),
        Animated.timing(fadeAnim, { toValue: 1, duration: 250, useNativeDriver: true }),
      ]).start();
    } else {
      slideAnim.setValue(0);
      fadeAnim.setValue(0);
    }
  }, [visible, slideAnim, fadeAnim]);

  const handleClose = useCallback(() => {
    Animated.parallel([
      Animated.timing(slideAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
      Animated.timing(fadeAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start(() => {
      onClose();
    });
  }, [onClose, slideAnim, fadeAnim]);

  const setActiveVideo = useCallback((videoId: string | null) => {
    setInternalVideoId(videoId);
    onVideoChange?.(videoId);
    console.log('[YouTubePlayer] Video changed:', videoId, 'by role:', role);
  }, [onVideoChange, role]);

  const handlePlayUrl = useCallback(() => {
    if (!isHost) return;
    setError('');
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setError('Please paste a YouTube Live link');
      return;
    }
    const videoId = extractYouTubeId(trimmed);
    if (!videoId) {
      setError('Invalid YouTube URL. Please use a valid YouTube Live link.');
      return;
    }
    if (!isLikelyLiveUrl(trimmed)) {
      setError('Only YouTube Live streams are allowed. Please paste a live broadcast link.');
      return;
    }
    setIsLoading(true);
    setActiveVideo(videoId);
    setUrlInput(trimmed);
    console.log('[YouTubePlayer] Host started live video:', videoId);
    setTimeout(() => setIsLoading(false), 800);
  }, [urlInput, isHost, setActiveVideo]);

  const handlePlaySample = useCallback((videoId: string) => {
    if (!isHost) return;
    setError('');
    setIsLoading(true);
    setActiveVideo(videoId);
    setUrlInput(`https://youtube.com/live/${videoId}`);
    console.log('[YouTubePlayer] Host playing live stream sample:', videoId);
    setTimeout(() => setIsLoading(false), 800);
  }, [isHost, setActiveVideo]);

  const handleOpenExternal = useCallback(() => {
    if (activeVideoId) {
      const url = `https://www.youtube.com/watch?v=${activeVideoId}`;
      Linking.openURL(url).catch(err => console.log('[YouTubePlayer] Failed to open URL:', err));
    }
  }, [activeVideoId]);

  const handleReset = useCallback(() => {
    if (!isHost) return;
    setActiveVideo(null);
    setUrlInput('');
    setError('');
    setIsLoading(false);
    console.log('[YouTubePlayer] Host stopped the live video');
  }, [isHost, setActiveVideo]);

  if (!visible) return null;

  const translateY = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [400, 0],
  });

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={handleClose}>
      <Animated.View style={[styles.overlay, { opacity: fadeAnim }]}>
        <TouchableOpacity style={styles.overlayTouch} activeOpacity={1} onPress={handleClose} />
        <Animated.View style={[styles.panel, { transform: [{ translateY }] }]}>
          <View style={styles.handleBar} />

          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Youtube size={22} color="#FF0000" />
              <View>
                <Text style={styles.headerTitle}>YouTube Live</Text>
                <View style={styles.liveTagRow}>
                  <Radio size={10} color="#FF3B30" />
                  <Text style={styles.liveTagText}>Live Broadcasts Only</Text>
                </View>
              </View>
            </View>
            <View style={styles.headerRight}>
              <View style={[styles.roleBadge, isHost ? styles.roleBadgeHost : styles.roleBadgeGuest]}>
                {isHost ? <Shield size={10} color="#FFD700" /> : <Eye size={10} color="#5AC8FA" />}
                <Text style={[styles.roleBadgeText, isHost ? styles.roleBadgeTextHost : styles.roleBadgeTextGuest]}>
                  {isHost ? (role === 'host' ? 'Host' : 'Admin') : 'Viewer'}
                </Text>
              </View>
              <TouchableOpacity style={styles.closeBtn} onPress={handleClose}>
                <X size={18} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
          </View>

          {!isHost && !activeVideoId && (
            <View style={styles.guestWaitingSection}>
              <View style={styles.guestWaitingIcon}>
                <EyeOff size={32} color={Colors.textMuted} />
              </View>
              <Text style={styles.guestWaitingTitle}>No Live Video Playing</Text>
              <Text style={styles.guestWaitingDesc}>
                The host hasn't started a YouTube Live broadcast yet. You'll be able to watch once they begin.
              </Text>
            </View>
          )}

          {!isHost && activeVideoId && (
            <View style={styles.guestInfoBanner}>
              <Eye size={14} color="#5AC8FA" />
              <Text style={styles.guestInfoText}>You are watching the host's live broadcast</Text>
            </View>
          )}

          {isHost && (
            <View style={styles.inputRow}>
              <View style={styles.inputWrap}>
                <Link2 size={16} color={Colors.textMuted} />
                <TextInput
                  style={styles.urlInput}
                  placeholder="Paste YouTube Live link here..."
                  placeholderTextColor={Colors.textMuted}
                  value={urlInput}
                  onChangeText={(text) => { setUrlInput(text); setError(''); }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="go"
                  onSubmitEditing={handlePlayUrl}
                />
                {urlInput.length > 0 && (
                  <TouchableOpacity onPress={() => { setUrlInput(''); setError(''); }}>
                    <X size={14} color={Colors.textMuted} />
                  </TouchableOpacity>
                )}
              </View>
              <TouchableOpacity style={styles.playBtn} onPress={handlePlayUrl} activeOpacity={0.8}>
                <LinearGradient
                  colors={['#FF0000', '#CC0000']}
                  style={styles.playBtnGrad}
                >
                  <Play size={16} color="#FFF" fill="#FFF" />
                </LinearGradient>
              </TouchableOpacity>
            </View>
          )}

          {error ? (
            <View style={styles.errorRow}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {activeVideoId ? (
            <View style={styles.playerSection}>
              {isLoading ? (
                <View style={styles.loadingWrap}>
                  <ActivityIndicator size="large" color="#FF0000" />
                  <Text style={styles.loadingText}>Loading live stream...</Text>
                </View>
              ) : (
                <View style={styles.videoContainer}>
                  <View style={styles.liveOverlayBadge}>
                    <View style={styles.liveDot} />
                    <Text style={styles.liveOverlayText}>LIVE</Text>
                  </View>
                  {Platform.OS === 'web' ? (
                    <iframe
                      src={`https://www.youtube.com/embed/${activeVideoId}?autoplay=1&rel=0`}
                      style={{ width: '100%', height: '100%', border: 'none', borderRadius: 14 } as any}
                      allow="autoplay; encrypted-media"
                      allowFullScreen
                    />
                  ) : (
                    <View style={styles.nativePlayerFallback}>
                      <View style={styles.thumbnailWrap}>
                        <View style={styles.thumbnailOverlay}>
                          <Youtube size={48} color="#FF0000" />
                          <Text style={styles.thumbnailIdText}>Live Stream</Text>
                          <TouchableOpacity style={styles.watchBtn} onPress={handleOpenExternal} activeOpacity={0.8}>
                            <LinearGradient
                              colors={['#FF0000', '#CC0000']}
                              style={styles.watchBtnGrad}
                            >
                              <ExternalLink size={16} color="#FFF" />
                              <Text style={styles.watchBtnText}>Watch on YouTube</Text>
                            </LinearGradient>
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  )}
                </View>
              )}

              <View style={styles.playerActions}>
                <TouchableOpacity style={styles.externalBtn} onPress={handleOpenExternal}>
                  <ExternalLink size={14} color="#FF0000" />
                  <Text style={styles.externalBtnText}>Open in YouTube</Text>
                </TouchableOpacity>
                {isHost && (
                  <TouchableOpacity style={styles.resetBtn} onPress={handleReset}>
                    <ChevronDown size={14} color={Colors.textSecondary} />
                    <Text style={styles.resetBtnText}>Stop Broadcast</Text>
                  </TouchableOpacity>
                )}
              </View>

              {!isHost && (
                <View style={styles.viewerNotice}>
                  <Users size={12} color={Colors.textMuted} />
                  <Text style={styles.viewerNoticeText}>Only the host can change or stop the live broadcast</Text>
                </View>
              )}
            </View>
          ) : isHost ? (
            <ScrollView style={styles.suggestScroll} showsVerticalScrollIndicator={false}>
              <View style={styles.suggestSection}>
                <View style={styles.suggestHeader}>
                  <Radio size={14} color="#FF3B30" />
                  <Text style={styles.suggestTitle}>Popular Live Streams</Text>
                </View>
                <Text style={styles.suggestSubtitle}>Select a live stream to broadcast to all guests</Text>
                <View style={styles.suggestList}>
                  {SAMPLE_LIVE_STREAMS.map((stream) => (
                    <TouchableOpacity
                      key={stream.id}
                      style={styles.suggestItem}
                      onPress={() => handlePlaySample(stream.id)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.suggestThumb}>
                        <Play size={14} color="#FF0000" fill="#FF0000" />
                      </View>
                      <View style={styles.suggestItemContent}>
                        <Text style={styles.suggestItemText} numberOfLines={1}>{stream.title}</Text>
                        <View style={styles.suggestLiveTag}>
                          <View style={styles.suggestLiveDot} />
                          <Text style={styles.suggestLiveText}>{stream.tag}</Text>
                        </View>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.hostInfoSection}>
                <View style={styles.hostInfoCard}>
                  <Shield size={16} color="#FFD700" />
                  <View style={styles.hostInfoTextWrap}>
                    <Text style={styles.hostInfoTitle}>Host Controls</Text>
                    <Text style={styles.hostInfoDesc}>
                      Only you can select and control the live broadcast. All guests in the room will watch together.
                    </Text>
                  </View>
                </View>
              </View>
            </ScrollView>
          ) : null}
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  overlayTouch: {
    flex: 1,
  },
  panel: {
    backgroundColor: '#141428',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingBottom: 30,
    maxHeight: '85%',
    borderTopWidth: 1,
    borderColor: 'rgba(255,0,0,0.15)',
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '800' as const,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  liveTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 1,
  },
  liveTagText: {
    color: '#FF3B30',
    fontSize: 10,
    fontWeight: '700' as const,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  roleBadgeHost: {
    backgroundColor: 'rgba(255,215,0,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.25)',
  },
  roleBadgeGuest: {
    backgroundColor: 'rgba(90,200,250,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(90,200,250,0.2)',
  },
  roleBadgeText: {
    fontSize: 10,
    fontWeight: '700' as const,
  },
  roleBadgeTextHost: {
    color: '#FFD700',
  },
  roleBadgeTextGuest: {
    color: '#5AC8FA',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestWaitingSection: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 12,
  },
  guestWaitingIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  guestWaitingTitle: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700' as const,
  },
  guestWaitingDesc: {
    color: Colors.textMuted,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    paddingHorizontal: 20,
  },
  guestInfoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(90,200,250,0.08)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(90,200,250,0.15)',
  },
  guestInfoText: {
    color: '#5AC8FA',
    fontSize: 12,
    fontWeight: '600' as const,
    flex: 1,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 14,
    paddingHorizontal: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  urlInput: {
    flex: 1,
    color: '#FFF',
    fontSize: 14,
    paddingVertical: 12,
  },
  playBtn: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  playBtnGrad: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  errorRow: {
    backgroundColor: 'rgba(255,59,48,0.12)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,59,48,0.25)',
  },
  errorText: {
    color: '#FF6B6B',
    fontSize: 12,
    fontWeight: '600' as const,
  },
  playerSection: {
    marginTop: 6,
  },
  loadingWrap: {
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 14,
  },
  loadingText: {
    color: Colors.textSecondary,
    fontSize: 13,
  },
  videoContainer: {
    width: '100%',
    height: 210,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#000',
    position: 'relative',
  },
  liveOverlayBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,0,0,0.85)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFF',
  },
  liveOverlayText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '800' as const,
    letterSpacing: 0.5,
  },
  nativePlayerFallback: {
    flex: 1,
  },
  thumbnailWrap: {
    flex: 1,
    backgroundColor: '#1a1a2e',
  },
  thumbnailOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  thumbnailIdText: {
    color: Colors.textSecondary,
    fontSize: 12,
  },
  watchBtn: {
    borderRadius: 22,
    overflow: 'hidden',
    marginTop: 4,
  },
  watchBtnGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 22,
  },
  watchBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700' as const,
  },
  playerActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    marginTop: 12,
  },
  externalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,0,0,0.1)',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: 'rgba(255,0,0,0.2)',
  },
  externalBtnText: {
    color: '#FF4444',
    fontSize: 12,
    fontWeight: '700' as const,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  resetBtnText: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '600' as const,
  },
  viewerNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
    paddingVertical: 8,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 10,
  },
  viewerNoticeText: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: '500' as const,
  },
  suggestScroll: {
    maxHeight: 300,
  },
  suggestSection: {
    marginTop: 6,
  },
  suggestHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  suggestTitle: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700' as const,
  },
  suggestSubtitle: {
    color: Colors.textMuted,
    fontSize: 11,
    marginBottom: 12,
  },
  suggestList: {
    gap: 8,
  },
  suggestItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  suggestThumb: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255,0,0,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestItemContent: {
    flex: 1,
    gap: 3,
  },
  suggestItemText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600' as const,
  },
  suggestLiveTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
  },
  suggestLiveDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#FF3B30',
  },
  suggestLiveText: {
    color: '#FF3B30',
    fontSize: 9,
    fontWeight: '800' as const,
    letterSpacing: 0.5,
  },
  hostInfoSection: {
    marginTop: 16,
    marginBottom: 8,
  },
  hostInfoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: 'rgba(255,215,0,0.06)',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.12)',
  },
  hostInfoTextWrap: {
    flex: 1,
    gap: 3,
  },
  hostInfoTitle: {
    color: '#FFD700',
    fontSize: 13,
    fontWeight: '700' as const,
  },
  hostInfoDesc: {
    color: Colors.textMuted,
    fontSize: 11,
    lineHeight: 16,
  },
});
