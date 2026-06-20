import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions,  Image } from 'react-native';
import { Eye, Swords } from 'lucide-react-native';
import Colors from '@/constants/colors';
import { LiveStream } from '@/types';
import AvatarWithFrame from '@/components/AvatarWithFrame';

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - 48) / 2;

interface StreamCardProps {
  stream: LiveStream;
  onPress: () => void;
}

function StreamCard({ stream, onPress }: StreamCardProps) {
  const formatViewers = (count: number): string => {
    if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
    return count.toString();
  };

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.85} testID={`stream-card-${stream.id}`}>
      <Image source={{ uri: stream.thumbnail }} style={styles.thumbnail} contentFit="cover" />
      <View style={styles.overlay} />
      <View style={styles.topBadges}>
        <View style={styles.liveBadge}>
          <View style={styles.liveDot} />
          <Text style={styles.liveText}>LIVE</Text>
        </View>
        {stream.isPK && (
          <View style={styles.pkBadge}>
            <Swords size={10} color="#FFF" />
            <Text style={styles.pkText}>PK</Text>
          </View>
        )}
      </View>
      <View style={styles.viewerBadge}>
        <Eye size={12} color="#FFF" />
        <Text style={styles.viewerText}>{formatViewers(stream.viewerCount)}</Text>
      </View>
      <View style={styles.bottomInfo}>
        <View style={styles.hostRow}>
          <AvatarWithFrame uri={stream.host.avatar} size={28} isCurrentUser={false} frameSvgaUrl={stream.host.frameUrl} frameColors={stream.host.frameUrl ? ['#FF2D55', '#FF6B8A'] as const : undefined} />
          <View style={styles.hostInfo}>
            <Text style={styles.hostName} numberOfLines={1}>{stream.host.name}</Text>
            <Text style={styles.streamTitle} numberOfLines={1}>{stream.title}</Text>
          </View>
        </View>
      </View>
      {stream.tags.length > 0 && (
        <View style={styles.tagContainer}>
          <Text style={styles.tagText}>{stream.tags[0]}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

export default React.memo(StreamCard);

const styles = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    height: CARD_WIDTH * 1.4,
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 12,
  },
  thumbnail: {
    width: '100%',
    height: '100%',
    borderRadius: 14,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.25)',
    borderRadius: 14,
  },
  topBadges: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    gap: 6,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FF3B30',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    gap: 4,
  },
  liveDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#FFF',
  },
  liveText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '800' as const,
    letterSpacing: 0.5,
  },
  pkBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.accent,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    gap: 3,
  },
  pkText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '800' as const,
  },
  viewerBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
    gap: 4,
  },
  viewerText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '600' as const,
  },
  bottomInfo: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 10,
  },
  hostRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  hostAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  hostInfo: {
    flex: 1,
  },
  hostName: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700' as const,
  },
  streamTitle: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 10,
    marginTop: 1,
  },
  tagContainer: {
    position: 'absolute',
    bottom: 50,
    right: 8,
    backgroundColor: 'rgba(255,45,85,0.8)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  tagText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '700' as const,
  },
});
