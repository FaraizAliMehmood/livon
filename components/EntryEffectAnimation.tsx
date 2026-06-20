import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Animated,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'react-native-linear-gradient';
import { SvgaPlayer as RNSvgaPlayer } from '@jayming/svga-player-rn';
import { resolveSvgaPlaybackUrl } from '../lib/gift-assets';

interface EntryEffectAnimationProps {
  visible: boolean;
  userName: string;
  entryEffectUrl: string;
  onFinish: () => void;
}

function EntryEffectAnimation({
  visible,
  userName,
  entryEffectUrl,
  onFinish,
}: EntryEffectAnimationProps) {
  const { width: screenW, height: screenH } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [isShowing, setIsShowing] = useState(false);
  const [svgaFailed, setSvgaFailed] = useState(false);
  const prevVisibleRef = useRef(false);
  const textOpacity = useRef(new Animated.Value(0)).current;
  const exitOpacity = useRef(new Animated.Value(1)).current;
  const finishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const playbackUrl = useMemo(
    () => resolveSvgaPlaybackUrl(entryEffectUrl),
    [entryEffectUrl],
  );

  const clearFinishTimer = useCallback(() => {
    if (finishTimerRef.current) {
      clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
  }, []);

  const finishAnimation = useCallback(() => {
    clearFinishTimer();
    setIsShowing(false);
    onFinish();
  }, [clearFinishTimer, onFinish]);

  const handleSvgaFinish = useCallback(() => {
    clearFinishTimer();
    Animated.timing(exitOpacity, {
      toValue: 0,
      duration: 400,
      useNativeDriver: true,
    }).start(() => {
      finishAnimation();
    });
  }, [clearFinishTimer, exitOpacity, finishAnimation]);

  const handleSvgaError = useCallback((error: string) => {
    console.log('[EntryEffect] SVGA playback failed:', error);
    setSvgaFailed(true);
    finishTimerRef.current = setTimeout(() => {
      finishAnimation();
    }, 1500);
  }, [finishAnimation]);

  useEffect(() => {
    const wasVisible = prevVisibleRef.current;
    prevVisibleRef.current = visible;

    if (visible && !wasVisible) {
      setSvgaFailed(false);
      setIsShowing(true);
      exitOpacity.setValue(1);
      textOpacity.setValue(0);

      Animated.timing(textOpacity, {
        toValue: 1,
        duration: 350,
        useNativeDriver: true,
      }).start();

      if (!playbackUrl) {
        finishTimerRef.current = setTimeout(() => {
          finishAnimation();
        }, 1500);
      }
      return;
    }

    if (!visible && wasVisible) {
      setIsShowing(false);
      clearFinishTimer();
    }
  }, [
    visible,
    playbackUrl,
    exitOpacity,
    textOpacity,
    finishAnimation,
    clearFinishTimer,
  ]);

  useEffect(() => {
    if (!isShowing || svgaFailed || !playbackUrl) {
      return;
    }

    finishTimerRef.current = setTimeout(() => {
      handleSvgaFinish();
    }, 20000);

    return clearFinishTimer;
  }, [isShowing, svgaFailed, playbackUrl, handleSvgaFinish, clearFinishTimer]);

  useEffect(() => () => {
    clearFinishTimer();
  }, [clearFinishTimer]);

  if (!visible && !isShowing) {
    return null;
  }

  return (
    <Modal
      visible={visible || isShowing}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={finishAnimation}
    >
      <Animated.View
        style={[
          styles.overlay,
          {
            width: screenW,
            height: screenH,
            opacity: exitOpacity,
          },
        ]}
        pointerEvents="none"
      >
        {playbackUrl && !svgaFailed ? (
          <View style={[styles.svgaLayer, { width: screenW, height: screenH }]}>
            <RNSvgaPlayer
              source={playbackUrl}
              style={{ width: screenW, height: screenH }}
              align="center"
              autoPlay
              loops={1}
              clearsAfterStop={false}
              onFinished={handleSvgaFinish}
              onError={(event) => handleSvgaError(event.error)}
            />
          </View>
        ) : null}

        <Animated.View
          style={[
            styles.nameBanner,
            {
              paddingTop: insets.top + 16,
              opacity: textOpacity,
            },
          ]}
          pointerEvents="none"
        >
          <LinearGradient
            colors={['rgba(0,0,0,0.72)', 'rgba(0,0,0,0.35)', 'transparent']}
            style={styles.nameBannerGradient}
          >
            <Text style={styles.nameText} numberOfLines={1}>
              {userName || 'Guest'}
            </Text>
            <Text style={styles.subtitleText}>joined the room</Text>
          </LinearGradient>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

export default React.memo(EntryEffectAnimation);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'transparent',
    ...(Platform.OS === 'web' ? { position: 'fixed' as const, top: 0, left: 0 } : {}),
  },
  svgaLayer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  nameBanner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 2,
  },
  nameBannerGradient: {
    paddingHorizontal: 24,
    paddingBottom: 28,
    alignItems: 'center',
  },
  nameText: {
    color: '#FFD700',
    fontSize: 30,
    fontWeight: '900' as const,
    textAlign: 'center',
    textShadowColor: 'rgba(255,215,0,0.45)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  subtitleText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600' as const,
    marginTop: 6,
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
});
