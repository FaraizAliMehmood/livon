import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Modal, FlatList,
  Animated, Platform, Alert, Image,
} from 'react-native';
import Sound, { PlayBackType } from 'react-native-nitro-sound';
import LinearGradient from 'react-native-linear-gradient';
import {
  pick,
  keepLocalCopy,
  types as DocumentTypes,
  errorCodes,
  isErrorWithCode,
} from '@react-native-documents/picker';
import {
  X, Play, Pause, SkipForward, SkipBack, Music, Volume2,
  VolumeX, Repeat, Shuffle, ListMusic, Upload, Trash2, FileAudio,
} from 'lucide-react-native';
import Colors from '../constants/colors';
import { mockTracks, trackGenres, AudioTrack } from '../mocks/tracks';

interface AudioPlayerPanelProps {
  visible: boolean;
  onClose: () => void;
}

const UPLOAD_COVERS = [
  'https://images.unsplash.com/photo-1614149162883-504ce4d13909?w=200&h=200&fit=crop',
  'https://images.unsplash.com/photo-1487180144351-b8472da7d491?w=200&h=200&fit=crop',
  'https://images.unsplash.com/photo-1507838153414-b4b713384a76?w=200&h=200&fit=crop',
  'https://images.unsplash.com/photo-1446057032654-9d8885db76c6?w=200&h=200&fit=crop',
  'https://images.unsplash.com/photo-1520523839897-bd33c68fb8d7?w=200&h=200&fit=crop',
];

type TabType = 'library' | 'uploads';

export default function AudioPlayerPanel({ visible, onClose }: AudioPlayerPanelProps) {
  const [activeTab, setActiveTab] = useState<TabType>('library');
  const [selectedGenre, setSelectedGenre] = useState<string>('All');
  const [currentTrack, setCurrentTrack] = useState<AudioTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isLooping, setIsLooping] = useState<boolean>(false);
  const [isShuffled, setIsShuffled] = useState<boolean>(false);
  const [position, setPosition] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [uploadedTracks, setUploadedTracks] = useState<AudioTrack[]>([]);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const isPlayerActiveRef = useRef(false);
  const currentUriRef = useRef<string | null>(null);
  const isLoopingRef = useRef(false);
  const isMutedRef = useRef(false);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;
  const uploadBounce = useRef(new Animated.Value(1)).current;

  const filteredTracks = selectedGenre === 'All'
    ? mockTracks
    : mockTracks.filter(t => t.genre === selectedGenre);

  const allTracks = activeTab === 'library' ? filteredTracks : uploadedTracks;

  useEffect(() => {
    if (visible) {
      Animated.spring(slideAnim, { toValue: 1, tension: 65, friction: 11, useNativeDriver: true }).start();
    } else {
      slideAnim.setValue(0);
    }
  }, [visible, slideAnim]);

  useEffect(() => {
    if (isPlaying) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.15, duration: 800, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isPlaying, pulseAnim]);

  useEffect(() => {
    isLoopingRef.current = isLooping;
  }, [isLooping]);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  const handleNextRef = useRef<() => void>(() => {});

  const clearPlaybackListeners = useCallback(() => {
    Sound.removePlayBackListener();
    Sound.removePlaybackEndListener();
  }, []);

  const stopPlayback = useCallback(async () => {
    clearPlaybackListeners();
    await Sound.stopPlayer();
    isPlayerActiveRef.current = false;
  }, [clearPlaybackListeners]);

  const attachPlaybackListeners = useCallback(() => {
    clearPlaybackListeners();
    Sound.addPlayBackListener((event: PlayBackType) => {
      setPosition(event.currentPosition);
      setDuration(event.duration);
    });
    Sound.addPlaybackEndListener(async () => {
      if (isLoopingRef.current && currentUriRef.current) {
        await Sound.startPlayer(currentUriRef.current);
        await Sound.setVolume(isMutedRef.current ? 0 : 1);
        setIsPlaying(true);
        return;
      }
      setIsPlaying(false);
      setPosition(0);
      handleNextRef.current();
    });
  }, [clearPlaybackListeners]);

  useEffect(() => {
    return () => {
      console.log('[AudioPlayer] Cleaning up sound on unmount');
      void stopPlayback();
    };
  }, [stopPlayback]);

  const loadAndPlay = useCallback(async (track: AudioTrack) => {
    try {
      setIsLoading(true);
      console.log('[AudioPlayer] Loading track:', track.title);

      if (isPlayerActiveRef.current) {
        await stopPlayback();
      }

      currentUriRef.current = track.audioUrl;
      attachPlaybackListeners();
      await Sound.startPlayer(track.audioUrl);
      await Sound.setVolume(isMutedRef.current ? 0 : 1);

      isPlayerActiveRef.current = true;
      setCurrentTrack(track);
      setIsPlaying(true);
      setIsLoading(false);
      console.log('[AudioPlayer] Now playing:', track.title);
    } catch (error) {
      console.log('[AudioPlayer] Error loading track:', error);
      setIsLoading(false);
      Alert.alert('Playback Error', 'Could not play this track. The file may be corrupted or unsupported.');
    }
  }, [attachPlaybackListeners, stopPlayback]);

  const handlePlayPause = useCallback(async () => {
    if (!isPlayerActiveRef.current) return;
    try {
      if (isPlaying) {
        await Sound.pausePlayer();
        console.log('[AudioPlayer] Paused');
      } else {
        await Sound.resumePlayer();
        console.log('[AudioPlayer] Resumed');
      }
      setIsPlaying(!isPlaying);
    } catch (error) {
      console.log('[AudioPlayer] Play/Pause error:', error);
    }
  }, [isPlaying]);

  const handleNext = useCallback(() => {
    if (!currentTrack) return;
    const tracks = activeTab === 'library' ? filteredTracks : uploadedTracks;
    const currentIndex = tracks.findIndex(t => t.id === currentTrack.id);
    let nextIndex: number;
    if (isShuffled) {
      nextIndex = Math.floor(Math.random() * tracks.length);
    } else {
      nextIndex = (currentIndex + 1) % tracks.length;
    }
    if (tracks[nextIndex]) {
      void loadAndPlay(tracks[nextIndex]);
    }
  }, [currentTrack, filteredTracks, uploadedTracks, activeTab, isShuffled, loadAndPlay]);

  useEffect(() => {
    handleNextRef.current = handleNext;
  }, [handleNext]);

  const handlePrev = useCallback(async () => {
    if (!currentTrack) return;
    if (position > 3000 && isPlayerActiveRef.current) {
      await Sound.seekToPlayer(0);
      setPosition(0);
      return;
    }
    const tracks = activeTab === 'library' ? filteredTracks : uploadedTracks;
    const currentIndex = tracks.findIndex(t => t.id === currentTrack.id);
    const prevIndex = currentIndex > 0 ? currentIndex - 1 : tracks.length - 1;
    if (tracks[prevIndex]) {
      void loadAndPlay(tracks[prevIndex]);
    }
  }, [currentTrack, filteredTracks, uploadedTracks, activeTab, position, loadAndPlay]);

  const handleToggleMute = useCallback(async () => {
    if (!isPlayerActiveRef.current) return;
    try {
      const newMuted = !isMuted;
      await Sound.setVolume(newMuted ? 0 : 1);
      setIsMuted(newMuted);
      console.log('[AudioPlayer] Muted:', newMuted);
    } catch (error) {
      console.log('[AudioPlayer] Mute error:', error);
    }
  }, [isMuted]);

  const handleToggleLoop = useCallback(() => {
    const newLoop = !isLooping;
    setIsLooping(newLoop);
    console.log('[AudioPlayer] Loop:', newLoop);
  }, [isLooping]);

  const handleClose = useCallback(async () => {
    await stopPlayback();
    currentUriRef.current = null;
    setCurrentTrack(null);
    setIsPlaying(false);
    setPosition(0);
    setDuration(0);
    onClose();
    console.log('[AudioPlayer] Panel closed, sound stopped');
  }, [onClose, stopPlayback]);

  const handleUploadMP3 = useCallback(async () => {
    try {
      setIsUploading(true);
      console.log('[AudioPlayer] Opening document picker for MP3...');

      Animated.sequence([
        Animated.timing(uploadBounce, { toValue: 0.9, duration: 100, useNativeDriver: true }),
        Animated.timing(uploadBounce, { toValue: 1, duration: 100, useNativeDriver: true }),
      ]).start();

      let asset: { uri: string; name: string | null; size: number | null };
      try {
        const [file] = await pick({
          type: [DocumentTypes.audio, 'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/aac', 'audio/m4a'],
        });

        if (!file?.uri) {
          console.log('[AudioPlayer] No asset returned');
          setIsUploading(false);
          return;
        }

        let audioUri = file.uri;
        if (file.name) {
          const [localCopy] = await keepLocalCopy({
            files: [{ uri: file.uri, fileName: file.name }],
            destination: 'cachesDirectory',
          });
          if (localCopy.status === 'success') {
            audioUri = localCopy.localUri;
          }
        }

        asset = { uri: audioUri, name: file.name, size: file.size };
      } catch (error) {
        if (isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED) {
          console.log('[AudioPlayer] Upload cancelled');
          setIsUploading(false);
          return;
        }
        throw error;
      }

      console.log('[AudioPlayer] File picked:', asset.name, 'Size:', asset.size, 'URI:', asset.uri);

      const fileName = (asset.name ?? 'upload').replace(/\.[^/.]+$/, '');
      const coverIndex = uploadedTracks.length % UPLOAD_COVERS.length;

      const newTrack: AudioTrack = {
        id: `upload_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        title: fileName,
        artist: 'My Upload',
        duration: 0,
        coverUrl: UPLOAD_COVERS[coverIndex],
        audioUrl: asset.uri,
        genre: 'Upload',
        isUploaded: true,
      };

      setUploadedTracks(prev => [newTrack, ...prev]);
      setActiveTab('uploads');
      setIsUploading(false);

      Alert.alert('Upload Success', `"${fileName}" has been added to your uploads!`);
      console.log('[AudioPlayer] Track uploaded successfully:', newTrack.title);
    } catch (error) {
      console.log('[AudioPlayer] Upload error:', error);
      setIsUploading(false);
      Alert.alert('Upload Failed', 'Could not upload the file. Please try again.');
    }
  }, [uploadedTracks.length, uploadBounce]);

  const handleDeleteUpload = useCallback((trackId: string) => {
    Alert.alert(
      'Remove Track',
      'Are you sure you want to remove this uploaded track?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            if (currentTrack?.id === trackId && isPlayerActiveRef.current) {
              await stopPlayback();
              currentUriRef.current = null;
              setCurrentTrack(null);
              setIsPlaying(false);
              setPosition(0);
              setDuration(0);
            }
            setUploadedTracks(prev => prev.filter(t => t.id !== trackId));
            console.log('[AudioPlayer] Deleted uploaded track:', trackId);
          },
        },
      ]
    );
  }, [currentTrack, stopPlayback]);

  const formatTime = (ms: number): string => {
    const totalSec = Math.floor(ms / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${min}:${sec.toString().padStart(2, '0')}`;
  };

  const progressRatio = duration > 0 ? position / duration : 0;

  const renderTrack = useCallback(({ item }: { item: AudioTrack }) => {
    const isActive = currentTrack?.id === item.id;
    return (
      <TouchableOpacity
        style={[styles.trackItem, isActive && styles.trackItemActive]}
        onPress={() => loadAndPlay(item)}
        activeOpacity={0.7}
        testID={`track-${item.id}`}
      >
        {item.isUploaded ? (
          <View style={styles.uploadedCoverWrap}>
            <LinearGradient
              colors={['#FF6B8A', '#FF2D55']}
              style={styles.uploadedCoverGrad}
            >
              <FileAudio size={20} color="#FFF" />
            </LinearGradient>
          </View>
        ) : (
          <Image source={{ uri: item.coverUrl }} style={styles.trackCover} />
        )}
        <View style={styles.trackInfo}>
          <Text style={[styles.trackTitle, isActive && styles.trackTitleActive]} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={styles.trackArtist} numberOfLines={1}>{item.artist}</Text>
        </View>
        <View style={styles.trackMeta}>
          {item.isUploaded ? (
            <TouchableOpacity
              style={styles.deleteBtn}
              onPress={() => handleDeleteUpload(item.id)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Trash2 size={14} color="#FF3B30" />
            </TouchableOpacity>
          ) : (
            <Text style={styles.trackDuration}>
              {Math.floor(item.duration / 60)}:{(item.duration % 60).toString().padStart(2, '0')}
            </Text>
          )}
          {isActive && isPlaying && (
            <View style={styles.playingIndicator}>
              <View style={[styles.playBar, styles.playBar1]} />
              <View style={[styles.playBar, styles.playBar2]} />
              <View style={[styles.playBar, styles.playBar3]} />
            </View>
          )}
        </View>
        {!item.isUploaded && (
          <View style={styles.genrePill}>
            <Text style={styles.genrePillText}>{item.genre}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  }, [currentTrack, isPlaying, loadAndPlay, handleDeleteUpload]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <View style={styles.overlay}>
        <Animated.View style={[
          styles.panel,
          {
            transform: [{
              translateY: slideAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [400, 0],
              }),
            }],
          },
        ]}>
          <LinearGradient
            colors={['#1A0A30', '#0D0D2B', '#0B0B1A']}
            style={styles.panelGradient}
          >
            <View style={styles.header}>
              <View style={styles.headerLeft}>
                <ListMusic size={20} color="#5AC8FA" />
                <Text style={styles.headerTitle}>Music Player</Text>
              </View>
              <View style={styles.headerRight}>
                <Animated.View style={{ transform: [{ scale: uploadBounce }] }}>
                  <TouchableOpacity
                    style={styles.uploadBtn}
                    onPress={handleUploadMP3}
                    disabled={isUploading}
                    testID="upload-mp3-btn"
                  >
                    <Upload size={14} color="#FFF" />
                    <Text style={styles.uploadBtnText}>
                      {isUploading ? 'Picking...' : 'Upload MP3'}
                    </Text>
                  </TouchableOpacity>
                </Animated.View>
                <TouchableOpacity style={styles.closeBtn} onPress={handleClose} testID="close-audio-panel">
                  <X size={18} color={Colors.textSecondary} />
                </TouchableOpacity>
              </View>
            </View>

            {currentTrack && (
              <View style={styles.nowPlaying}>
                <LinearGradient
                  colors={['rgba(90,200,250,0.12)', 'rgba(123,97,255,0.08)']}
                  style={styles.nowPlayingGrad}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  <Animated.View style={[styles.nowPlayingCoverWrap, { transform: [{ scale: pulseAnim }] }]}>
                    {currentTrack.isUploaded ? (
                      <LinearGradient
                        colors={['#FF6B8A', '#FF2D55']}
                        style={styles.nowPlayingUploadCover}
                      >
                        <FileAudio size={28} color="#FFF" />
                      </LinearGradient>
                    ) : (
                      <Image source={{ uri: currentTrack.coverUrl }} style={styles.nowPlayingCover} />
                    )}
                    {isPlaying && <View style={styles.nowPlayingGlow} />}
                  </Animated.View>
                  <View style={styles.nowPlayingInfo}>
                    <View style={styles.nowPlayingTitleRow}>
                      <Text style={styles.nowPlayingTitle} numberOfLines={1}>{currentTrack.title}</Text>
                      {currentTrack.isUploaded && (
                        <View style={styles.uploadedBadge}>
                          <Upload size={8} color="#FF6B8A" />
                          <Text style={styles.uploadedBadgeText}>MY</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.nowPlayingArtist} numberOfLines={1}>{currentTrack.artist}</Text>
                    <View style={styles.progressBarWrap}>
                      <View style={styles.progressBarBg}>
                        <View style={[styles.progressBarFill, { width: `${progressRatio * 100}%` }]} />
                      </View>
                      <View style={styles.timeRow}>
                        <Text style={styles.timeText}>{formatTime(position)}</Text>
                        <Text style={styles.timeText}>{formatTime(duration)}</Text>
                      </View>
                    </View>
                  </View>
                </LinearGradient>

                <View style={styles.controls}>
                  <TouchableOpacity
                    style={[styles.controlBtn, isShuffled && styles.controlBtnActive]}
                    onPress={() => setIsShuffled(!isShuffled)}
                  >
                    <Shuffle size={16} color={isShuffled ? '#5AC8FA' : Colors.textMuted} />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.controlBtn} onPress={handlePrev}>
                    <SkipBack size={20} color="#FFF" fill="#FFF" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.playPauseBtn}
                    onPress={handlePlayPause}
                    testID="play-pause-btn"
                  >
                    <LinearGradient
                      colors={isPlaying ? ['#FF2D55', '#FF6B8A'] : ['#5AC8FA', '#0A84FF']}
                      style={styles.playPauseGrad}
                    >
                      {isPlaying ? (
                        <Pause size={22} color="#FFF" fill="#FFF" />
                      ) : (
                        <Play size={22} color="#FFF" fill="#FFF" />
                      )}
                    </LinearGradient>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.controlBtn} onPress={handleNext}>
                    <SkipForward size={20} color="#FFF" fill="#FFF" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.controlBtn, isLooping && styles.controlBtnActive]}
                    onPress={handleToggleLoop}
                  >
                    <Repeat size={16} color={isLooping ? '#5AC8FA' : Colors.textMuted} />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity style={styles.muteRow} onPress={handleToggleMute}>
                  {isMuted ? (
                    <VolumeX size={14} color="#FF3B30" />
                  ) : (
                    <Volume2 size={14} color="#34C759" />
                  )}
                  <Text style={[styles.muteText, isMuted && { color: '#FF3B30' }]}>
                    {isMuted ? 'Muted' : 'Sound On'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            <View style={styles.tabRow}>
              <TouchableOpacity
                style={[styles.tabBtn, activeTab === 'library' && styles.tabBtnActive]}
                onPress={() => setActiveTab('library')}
              >
                <ListMusic size={14} color={activeTab === 'library' ? '#5AC8FA' : Colors.textMuted} />
                <Text style={[styles.tabBtnText, activeTab === 'library' && styles.tabBtnTextActive]}>
                  Library
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.tabBtn, activeTab === 'uploads' && styles.tabBtnActive]}
                onPress={() => setActiveTab('uploads')}
              >
                <Upload size={14} color={activeTab === 'uploads' ? '#FF6B8A' : Colors.textMuted} />
                <Text style={[styles.tabBtnText, activeTab === 'uploads' && styles.tabBtnTextActive]}>
                  My Uploads
                </Text>
                {uploadedTracks.length > 0 && (
                  <View style={styles.uploadCountBadge}>
                    <Text style={styles.uploadCountText}>{uploadedTracks.length}</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>

            {activeTab === 'library' && (
              <View style={styles.genreRow}>
                <FlatList
                  data={trackGenres}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyExtractor={(item) => item}
                  contentContainerStyle={styles.genreList}
                  renderItem={({ item }) => (
                    <TouchableOpacity
                      style={[styles.genreChip, selectedGenre === item && styles.genreChipActive]}
                      onPress={() => setSelectedGenre(item)}
                    >
                      <Text style={[styles.genreChipText, selectedGenre === item && styles.genreChipTextActive]}>
                        {item}
                      </Text>
                    </TouchableOpacity>
                  )}
                />
              </View>
            )}

            {activeTab === 'uploads' && uploadedTracks.length === 0 ? (
              <View style={styles.emptyUploads}>
                <View style={styles.emptyUploadIcon}>
                  <LinearGradient
                    colors={['rgba(255,107,138,0.15)', 'rgba(255,45,85,0.08)']}
                    style={styles.emptyUploadIconGrad}
                  >
                    <Upload size={32} color="#FF6B8A" />
                  </LinearGradient>
                </View>
                <Text style={styles.emptyUploadTitle}>No Uploads Yet</Text>
                <Text style={styles.emptyUploadDesc}>
                  Upload your own MP3 files to play during your broadcast
                </Text>
                <TouchableOpacity
                  style={styles.emptyUploadBtn}
                  onPress={handleUploadMP3}
                  disabled={isUploading}
                >
                  <LinearGradient
                    colors={['#FF6B8A', '#FF2D55']}
                    style={styles.emptyUploadBtnGrad}
                  >
                    <Upload size={16} color="#FFF" />
                    <Text style={styles.emptyUploadBtnText}>Upload MP3 File</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            ) : (
              <FlatList
                data={allTracks}
                renderItem={renderTrack}
                keyExtractor={(item) => item.id}
                style={styles.trackList}
                contentContainerStyle={styles.trackListContent}
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={
                  <View style={styles.emptyState}>
                    <Music size={36} color={Colors.textMuted} />
                    <Text style={styles.emptyText}>No tracks in this genre</Text>
                  </View>
                }
              />
            )}

            {isLoading && (
              <View style={styles.loadingOverlay}>
                <View style={styles.loadingPill}>
                  <Music size={14} color="#5AC8FA" />
                  <Text style={styles.loadingText}>Loading...</Text>
                </View>
              </View>
            )}
          </LinearGradient>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  panel: {
    maxHeight: '90%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  panelGradient: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    color: '#FFF',
    fontSize: 17,
    fontWeight: '700' as const,
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,45,85,0.2)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: 'rgba(255,45,85,0.35)',
  },
  uploadBtnText: {
    color: '#FF6B8A',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nowPlaying: {
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  nowPlayingGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 18,
    gap: 14,
    borderWidth: 1,
    borderColor: 'rgba(90,200,250,0.15)',
  },
  nowPlayingCoverWrap: {
    position: 'relative',
  },
  nowPlayingCover: {
    width: 64,
    height: 64,
    borderRadius: 14,
  },
  nowPlayingUploadCover: {
    width: 64,
    height: 64,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nowPlayingGlow: {
    ...StyleSheet.absoluteFill,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: 'rgba(90,200,250,0.5)',
  },
  nowPlayingInfo: {
    flex: 1,
  },
  nowPlayingTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  nowPlayingTitle: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700' as const,
    marginBottom: 2,
    flexShrink: 1,
  },
  uploadedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255,107,138,0.15)',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  uploadedBadgeText: {
    color: '#FF6B8A',
    fontSize: 8,
    fontWeight: '800' as const,
  },
  nowPlayingArtist: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '500' as const,
    marginBottom: 8,
  },
  progressBarWrap: {
    gap: 4,
  },
  progressBarBg: {
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: 4,
    backgroundColor: '#5AC8FA',
    borderRadius: 2,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeText: {
    color: Colors.textMuted,
    fontSize: 10,
    fontWeight: '500' as const,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    marginTop: 12,
  },
  controlBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlBtnActive: {
    backgroundColor: 'rgba(90,200,250,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(90,200,250,0.3)',
  },
  playPauseBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    overflow: 'hidden',
  },
  playPauseGrad: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  muteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  muteText: {
    color: '#34C759',
    fontSize: 11,
    fontWeight: '600' as const,
  },
  tabRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 10,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  tabBtnActive: {
    backgroundColor: 'rgba(90,200,250,0.1)',
    borderColor: 'rgba(90,200,250,0.25)',
  },
  tabBtnText: {
    color: Colors.textMuted,
    fontSize: 12,
    fontWeight: '600' as const,
  },
  tabBtnTextActive: {
    color: '#FFF',
  },
  uploadCountBadge: {
    backgroundColor: '#FF2D55',
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  uploadCountText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '800' as const,
  },
  genreRow: {
    marginBottom: 8,
  },
  genreList: {
    paddingHorizontal: 16,
    gap: 8,
  },
  genreChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  genreChipActive: {
    backgroundColor: 'rgba(90,200,250,0.15)',
    borderColor: 'rgba(90,200,250,0.4)',
  },
  genreChipText: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '600' as const,
  },
  genreChipTextActive: {
    color: '#5AC8FA',
  },
  trackList: {
    maxHeight: 260,
  },
  trackListContent: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  trackItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 14,
    marginBottom: 6,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 0.5,
    borderColor: 'rgba(255,255,255,0.06)',
    gap: 10,
  },
  trackItemActive: {
    backgroundColor: 'rgba(90,200,250,0.1)',
    borderColor: 'rgba(90,200,250,0.25)',
  },
  trackCover: {
    width: 44,
    height: 44,
    borderRadius: 10,
  },
  uploadedCoverWrap: {
    width: 44,
    height: 44,
    borderRadius: 10,
    overflow: 'hidden',
  },
  uploadedCoverGrad: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  trackInfo: {
    flex: 1,
  },
  trackTitle: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '600' as const,
  },
  trackTitleActive: {
    color: '#5AC8FA',
  },
  trackArtist: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: '500' as const,
    marginTop: 1,
  },
  trackMeta: {
    alignItems: 'flex-end',
    gap: 4,
  },
  trackDuration: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: '500' as const,
  },
  deleteBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,59,48,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playingIndicator: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    height: 14,
  },
  playBar: {
    width: 3,
    borderRadius: 1.5,
    backgroundColor: '#5AC8FA',
  },
  playBar1: {
    height: 8,
  },
  playBar2: {
    height: 14,
  },
  playBar3: {
    height: 10,
  },
  genrePill: {
    position: 'absolute',
    top: 4,
    right: 8,
  },
  genrePillText: {
    color: Colors.textMuted,
    fontSize: 9,
    fontWeight: '600' as const,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 10,
  },
  emptyText: {
    color: Colors.textMuted,
    fontSize: 14,
    fontWeight: '500' as const,
  },
  emptyUploads: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    paddingHorizontal: 32,
    gap: 12,
  },
  emptyUploadIcon: {
    marginBottom: 4,
  },
  emptyUploadIconGrad: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyUploadTitle: {
    color: '#FFF',
    fontSize: 17,
    fontWeight: '700' as const,
  },
  emptyUploadDesc: {
    color: Colors.textMuted,
    fontSize: 13,
    fontWeight: '500' as const,
    textAlign: 'center' as const,
    lineHeight: 18,
  },
  emptyUploadBtn: {
    marginTop: 8,
    borderRadius: 16,
    overflow: 'hidden',
  },
  emptyUploadBtnGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  emptyUploadBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700' as const,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingTop: 60,
    zIndex: 10,
  },
  loadingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(90,200,250,0.15)',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(90,200,250,0.3)',
  },
  loadingText: {
    color: '#5AC8FA',
    fontSize: 12,
    fontWeight: '600' as const,
  },
});
