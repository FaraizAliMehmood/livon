import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  Animated, Dimensions, Modal, ActivityIndicator,
} from 'react-native';
import { X, Film } from 'lucide-react-native';
import Colors from '../constants/colors';
import { EmojiSet, EmojiSticker } from '../types';
import { mockEmojiSets } from '../mocks/data';
import { EMOJIS_API_URL } from '../lib/config';
import EmojiSvgaPreview, { emojiHasSvga, getEmojiSvgaUrl } from './EmojiSvgaPreview';
import {
  listEmojiSets,
  listEmojis,
  mapApiEmojiToSticker,
  mapApiEmojiSetToEmojiSet,
  type ApiEmojiSet,
} from '../lib/api';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const EMOJI_SIZE = 56;
const EMOJI_GAP = 10;
const _COLUMNS = Math.floor((SCREEN_WIDTH - 32) / (EMOJI_SIZE + EMOJI_GAP));

interface EmojiPanelProps {
  visible: boolean;
  onClose: () => void;
  onEmojiSelect: (emoji: EmojiSticker) => void;
  bottomInset?: number;
}

function buildSetsFromApiEmojis(
  stickers: EmojiSticker[],
  setMetaItems: ApiEmojiSet[],
): EmojiSet[] {
  if (stickers.length === 0) return [];

  const setMeta = new Map(setMetaItems.map(set => [set.id, set]));
  const grouped = new Map<string, EmojiSticker[]>();

  for (const emoji of stickers) {
    const list = grouped.get(emoji.setId) ?? [];
    list.push(emoji);
    grouped.set(emoji.setId, list);
  }

  return [...grouped.entries()]
    .map(([setId, emojis]) => {
      const meta = setMeta.get(setId);
      return mapApiEmojiSetToEmojiSet(
        meta ?? {
          id: setId,
          name: 'Emojis',
          icon: emojis[0]?.preview || '😀',
          isEnabled: true,
          order: 0,
          createdAt: Date.now(),
        },
        emojis.sort((a, b) => a.order - b.order),
      );
    })
    .filter(set => set.isEnabled && set.emojis.length > 0)
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

export default function EmojiPanel({ visible, onClose, onEmojiSelect, bottomInset = 0 }: EmojiPanelProps) {
  const [emojiSets, setEmojiSets] = useState<EmojiSet[]>([]);
  const [activeSetId, setActiveSetId] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const scaleAnims = useRef<Record<string, Animated.Value>>({}).current;

  const activeSet = React.useMemo(() => {
    if (!activeSetId && emojiSets.length > 0) return emojiSets[0];
    return emojiSets.find(s => s.id === activeSetId) ?? emojiSets[0];
  }, [activeSetId, emojiSets]);

  const loadEmojis = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      console.log('[EmojiPanel] Fetching emojis from', EMOJIS_API_URL);

      const [emojiData, setData] = await Promise.all([
        listEmojis({ limit: 100 }),
        listEmojiSets({ enabled: true, limit: 100 }).catch(() => ({ items: [] as ApiEmojiSet[], total: 0, skip: 0, limit: 0 })),
      ]);

      const stickers = emojiData.items.map(mapApiEmojiToSticker);
      const sets = buildSetsFromApiEmojis(stickers, setData.items);

      if (sets.length > 0) {
        setEmojiSets(sets);
        setActiveSetId(prev => (prev && sets.some(s => s.id === prev) ? prev : sets[0].id));
        console.log('[EmojiPanel] Loaded', stickers.length, 'emoji(s) from', EMOJIS_API_URL);
        return;
      }

      const fallback = mockEmojiSets.filter(s => s.isEnabled && s.emojis.length > 0);
      setEmojiSets(fallback);
      setActiveSetId(prev => (prev && fallback.some(s => s.id === prev) ? prev : fallback[0]?.id ?? ''));
      console.log('[EmojiPanel] /api/emojis returned no items, using mock data');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load emojis';
      setLoadError(message);
      const fallback = mockEmojiSets.filter(s => s.isEnabled && s.emojis.length > 0);
      setEmojiSets(fallback);
      setActiveSetId(prev => (prev && fallback.some(s => s.id === prev) ? prev : fallback[0]?.id ?? ''));
      console.log('[EmojiPanel] Failed to load from', EMOJIS_API_URL, ':', message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!visible) return;
    void loadEmojis();
  }, [visible, loadEmojis]);

  const getScaleAnim = useCallback((id: string) => {
    if (!scaleAnims[id]) {
      scaleAnims[id] = new Animated.Value(1);
    }
    return scaleAnims[id];
  }, [scaleAnims]);

  const handleEmojiPress = useCallback((emoji: EmojiSticker) => {
    const anim = getScaleAnim(emoji.id);
    Animated.sequence([
      Animated.timing(anim, { toValue: 1.3, duration: 100, useNativeDriver: true }),
      Animated.timing(anim, { toValue: 0.9, duration: 80, useNativeDriver: true }),
      Animated.timing(anim, { toValue: 1, duration: 60, useNativeDriver: true }),
    ]).start();
    onEmojiSelect(emoji);
    console.log('[EmojiPanel] Selected emoji:', emoji.name, getEmojiSvgaUrl(emoji) ?? emoji.preview);
  }, [getScaleAnim, onEmojiSelect]);

  const renderEmojiIcon = useCallback((emoji: EmojiSticker, size = EMOJI_SIZE - 8) => {
    if (getEmojiSvgaUrl(emoji)) {
      return <EmojiSvgaPreview emoji={emoji} size={size} />;
    }
    return <Text style={panelStyles.emojiText}>{emoji.preview}</Text>;
  }, []);

  if (!visible) return null;

  const hasSets = emojiSets.length > 0;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={panelStyles.overlay}>
        <TouchableOpacity style={panelStyles.backdrop} activeOpacity={1} onPress={onClose} />
        <View style={[panelStyles.container, { paddingBottom: Math.max(bottomInset, 16) }]}>
          <View style={panelStyles.handle} />

          <View style={panelStyles.header}>
            <Text style={panelStyles.title}>Emojis</Text>
            <TouchableOpacity onPress={onClose} style={panelStyles.closeBtn} testID="emoji-panel-close">
              <X size={20} color={Colors.text} />
            </TouchableOpacity>
          </View>

          {!hasSets && loading ? (
            <View style={panelStyles.loadingWrap}>
              <ActivityIndicator size="small" color="#FF6EC7" />
              <Text style={panelStyles.loadingText}>Loading emojis...</Text>
            </View>
          ) : !hasSets ? (
            <View style={panelStyles.loadingWrap}>
              <Text style={panelStyles.loadingText}>{loadError ?? 'No emojis available'}</Text>
            </View>
          ) : (
            <>
              {emojiSets.length > 1 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={panelStyles.tabsContainer}
                  style={panelStyles.tabsScroll}
                >
                  {emojiSets.map(set => {
                    const isActive = activeSet?.id === set.id;
                    return (
                      <TouchableOpacity
                        key={set.id}
                        style={[panelStyles.tab, isActive && panelStyles.tabActive]}
                        onPress={() => setActiveSetId(set.id)}
                        activeOpacity={0.7}
                      >
                        <Text style={panelStyles.tabIcon}>{set.icon}</Text>
                        <Text style={[panelStyles.tabLabel, isActive && panelStyles.tabLabelActive]}>
                          {set.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}

              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={panelStyles.emojiGridContainer}
                style={panelStyles.emojiScroll}
              >
                {loading ? (
                  <View style={panelStyles.loadingWrap}>
                    <ActivityIndicator size="small" color="#FF6EC7" />
                  </View>
                ) : activeSet ? (
                  <View style={panelStyles.emojiGrid}>
                    {activeSet.emojis.map(emoji => {
                      const scale = getScaleAnim(emoji.id);
                      return (
                        <TouchableOpacity
                          key={emoji.id}
                          activeOpacity={0.7}
                          onPress={() => handleEmojiPress(emoji)}
                          testID={`emoji-${emoji.id}`}
                        >
                          <Animated.View
                            style={[
                              panelStyles.emojiCircle,
                              { transform: [{ scale }] },
                            ]}
                          >
                            <View style={panelStyles.emojiIconWrap}>
                              {renderEmojiIcon(emoji)}
                              {emojiHasSvga(emoji) && (
                                <View style={panelStyles.svgaBadge}>
                                  <Film size={8} color="#00D4FF" />
                                </View>
                              )}
                            </View>
                          </Animated.View>
                          <Text style={panelStyles.emojiName} numberOfLines={1}>{emoji.name}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ) : null}
              </ScrollView>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const panelStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  container: {
    backgroundColor: Colors.darkCard,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 8,
    maxHeight: '55%',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.darkBorder,
    alignSelf: 'center',
    marginBottom: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingWrap: {
    minHeight: 160,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 20,
  },
  loadingText: {
    fontSize: 13,
    color: Colors.textMuted,
    textAlign: 'center' as const,
  },
  tabsScroll: {
    maxHeight: 52,
    borderBottomWidth: 0.5,
    borderBottomColor: Colors.darkBorder,
  },
  tabsContainer: {
    paddingHorizontal: 16,
    gap: 6,
    paddingBottom: 10,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  tabActive: {
    backgroundColor: '#FF6EC718',
    borderColor: '#FF6EC7',
  },
  tabIcon: {
    fontSize: 16,
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '600' as const,
    color: Colors.textMuted,
  },
  tabLabelActive: {
    color: '#FF6EC7',
  },
  emojiScroll: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 120,
    maxHeight: 300,
  },
  emojiGridContainer: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  emojiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: EMOJI_GAP,
    justifyContent: 'flex-start',
  },
  emojiCircle: {
    width: EMOJI_SIZE,
    height: EMOJI_SIZE,
    borderRadius: EMOJI_SIZE / 2,
    backgroundColor: 'rgba(255,110,199,0.08)',
    borderWidth: 1.5,
    borderColor: '#FF6EC730',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiIconWrap: {
    width: EMOJI_SIZE - 8,
    height: EMOJI_SIZE - 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  svgaBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: 'rgba(0,212,255,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(0,212,255,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiText: {
    fontSize: 28,
  },
  emojiName: {
    fontSize: 9,
    color: Colors.textMuted,
    textAlign: 'center' as const,
    marginTop: 3,
    width: EMOJI_SIZE,
  },
});
