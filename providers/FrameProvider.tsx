import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useMutation } from '@tanstack/react-query';
import createContextHook from '@nkzw/create-context-hook';
import { AvatarFrame } from '@/types';

const EQUIPPED_FRAME_KEY = '@equipped_frame';

export const [FrameProvider, useFrame] = createContextHook(() => {
  const [equippedFrame, setEquippedFrame] = useState<AvatarFrame | null>(null);

  const frameQuery = useQuery({
    queryKey: ['equipped-frame'],
    queryFn: async () => {
      const stored = await AsyncStorage.getItem(EQUIPPED_FRAME_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as AvatarFrame;
        if (parsed.expiresAt && parsed.expiresAt < Date.now()) {
          await AsyncStorage.removeItem(EQUIPPED_FRAME_KEY);
          return null;
        }
        return parsed;
      }
      return null;
    },
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
  });

  const frameLoadedRef = useRef<boolean>(false);

  useEffect(() => {
    if (frameQuery.data !== undefined && !frameLoadedRef.current) {
      frameLoadedRef.current = true;
      setEquippedFrame(frameQuery.data);
    }
  }, [frameQuery.data]);

  const equipMutation = useMutation({
    mutationFn: async (frame: AvatarFrame | null) => {
      if (frame) {
        await AsyncStorage.setItem(EQUIPPED_FRAME_KEY, JSON.stringify(frame));
      } else {
        await AsyncStorage.removeItem(EQUIPPED_FRAME_KEY);
      }
      return frame;
    },
    onSuccess: (frame) => {
      setEquippedFrame(frame);
      console.log('[Frame] Equipped frame:', frame?.name ?? 'none');
    },
  });

  const equipFrameFn = equipMutation.mutate;
  const equipFrame = useCallback((frame: AvatarFrame | null) => {
    equipFrameFn(frame);
  }, [equipFrameFn]);

  return useMemo(() => ({
    equippedFrame,
    equipFrame,
    isLoading: frameQuery.isLoading,
  }), [equippedFrame, equipFrame, frameQuery.isLoading]);
});
