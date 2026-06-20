import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { LinearGradient } from 'react-native-linear-gradient';
import { Crown } from 'lucide-react-native';
import type { TeenPattiPlayer, TeenPattiSyncedRound } from '../utils/teen-patti-engine';
import { getTeenPattiRevealAt } from '../utils/teen-patti-engine';

const PLAYER_COLORS: Record<TeenPattiPlayer, { gradient: [string, string]; accent: string }> = {
  A: { gradient: ['#2980b9', '#3498db'], accent: '#3498db' },
  B: { gradient: ['#7d3c98', '#9b59b6'], accent: '#9b59b6' },
  C: { gradient: ['#d35400', '#e67e22'], accent: '#e67e22' },
};

const DISPLAY_MS = 4000;
const RESULT_GRACE_MS = 6000;

interface TeenPattiResultBannerProps {
  syncedRound: TeenPattiSyncedRound | null;
}

function TeenPattiResultBanner({ syncedRound }: TeenPattiResultBannerProps) {
  const [visibleResult, setVisibleResult] = useState<TeenPattiSyncedRound | null>(null);
  const slideAnim = useRef(new Animated.Value(-120)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const revealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shownRoundIdRef = useRef<string | null>(null);

  const clearTimers = useCallback(() => {
    if (revealTimerRef.current) {
      clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const hideBanner = useCallback(() => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: -120,
        duration: 280,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setVisibleResult(null);
    });
  }, [slideAnim, opacityAnim]);

  const showBanner = useCallback((round: TeenPattiSyncedRound) => {
    if (shownRoundIdRef.current === round.roundId) return;
    shownRoundIdRef.current = round.roundId;
    setVisibleResult(round);

    slideAnim.setValue(-120);
    opacityAnim.setValue(0);

    Animated.parallel([
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 72,
        friction: 11,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 260,
        useNativeDriver: true,
      }),
    ]).start();

    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      hideBanner();
    }, DISPLAY_MS);
  }, [slideAnim, opacityAnim, hideBanner]);

  useEffect(() => {
    clearTimers();

    if (!syncedRound) return;

    const revealAt = getTeenPattiRevealAt(syncedRound);
    const delay = revealAt - Date.now();

    if (delay < -RESULT_GRACE_MS) return;
    if (shownRoundIdRef.current === syncedRound.roundId) return;

    if (delay <= 0) {
      showBanner(syncedRound);
      return;
    }

    revealTimerRef.current = setTimeout(() => {
      showBanner(syncedRound);
    }, delay);

    return clearTimers;
  }, [syncedRound, clearTimers, showBanner]);

  useEffect(() => () => clearTimers(), [clearTimers]);

  if (!visibleResult) return null;

  const winner = visibleResult.winner;
  const colors = PLAYER_COLORS[winner];
  const handType = visibleResult.players[winner]?.handType ?? 'High Card';

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity: opacityAnim,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <View style={[styles.bannerWrap, { borderColor: colors.accent }]}>
        <LinearGradient
          colors={colors.gradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.gradient}
        >
          <View style={styles.iconWrap}>
            <Crown size={11} color="#FFD700" fill="#FFD700" />
          </View>

          <View style={styles.textWrap}>
            <Text style={styles.gameLabel}>Teen Patti</Text>
            <Text style={styles.divider}>•</Text>
            <View style={styles.winnerBadge}>
              <Text style={styles.winnerLetter}>{winner}</Text>
            </View>
            <Text style={styles.resultText}> wins</Text>
            <Text style={styles.handType}> ({handType})</Text>
          </View>

          <Text style={styles.roundLabel}>R{visibleResult.roundNumber}</Text>
        </LinearGradient>
      </View>
    </Animated.View>
  );
}

export default React.memo(TeenPattiResultBanner);

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 8,
    right: 8,
    zIndex: 185,
  },
  bannerWrap: {
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.28,
    shadowRadius: 4,
    elevation: 5,
  },
  gradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  iconWrap: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  textWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'nowrap',
  },
  gameLabel: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 10,
    fontWeight: '700' as const,
  },
  divider: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 10,
    marginHorizontal: 5,
  },
  winnerBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#FFD700',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  winnerLetter: {
    color: '#1a1a2e',
    fontSize: 11,
    fontWeight: '900' as const,
  },
  resultText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '800' as const,
  },
  handType: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 10,
    fontWeight: '600' as const,
  },
  roundLabel: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 9,
    fontWeight: '700' as const,
    marginLeft: 6,
  },
});
