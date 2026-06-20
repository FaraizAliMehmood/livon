import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList, Modal, ScrollView, Animated, Image, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets, initialWindowMetrics } from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
import { Coins, Minus, Plus, Film } from 'lucide-react-native';
import Colors from '../constants/colors';
import { mockGifts, mockCashbackGifts, currentUser } from '../mocks/data';
import GiftBox3D from './GiftBox3D';
import GiftSvgaPreview from './GiftSvgaPreview';
import { Gift, CashbackGift, Seat, User } from '../types';
import { getGiftSvgaUrl, giftHasSvga } from '../lib/gift-assets';
import { listGifts, mapApiGiftToGift } from '../lib/api';
import { useAdminSettings } from '../providers/AdminSettingsProvider';

interface GiftPanelProps {
  visible: boolean;
  onClose: () => void;
  onSend: (gift: Gift, count: number) => void;
  onSendCashback?: (cashbackGift: CashbackGift) => void;
  seats?: Seat[];
  targetUser?: User | null;
  onSelectTarget?: (user: User) => void;
  targetUsers?: User[];
  onToggleTarget?: (user: User) => void;
  hostId?: string;
  userCoins?: number;
}

const categories = ['popular', 'luxury', 'romantic', 'funny', 'cashback'] as const;
const categoryLabels: Record<string, string> = {
  popular: 'Popular',
  luxury: 'Luxury',
  romantic: 'Love',
  funny: 'Fun',
  cashback: '💰 Cashback',
};

const QUICK_AMOUNTS = [1, 10, 66, 99, 143, 520, 1314];
const API_SVGA_TABS = new Set<string>(['funny', 'romantic']);

function isApiSvgaTab(category: string): boolean {
  return API_SVGA_TABS.has(category);
}

function GiftPanel({ visible, onClose, onSend, onSendCashback, seats, targetUser, onSelectTarget, targetUsers, onToggleTarget, hostId, userCoins }: GiftPanelProps) {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, initialWindowMetrics?.insets.bottom ?? 0);
  const balanceCoins = userCoins ?? currentUser.coins;
  const isMulti = Array.isArray(targetUsers) && typeof onToggleTarget === 'function';
  const selectedTargetIds = useMemo(() => new Set((targetUsers ?? []).map(u => u.id)), [targetUsers]);
  const [selectedCategory, setSelectedCategory] = useState<string>('popular');
  const [selectedGift, setSelectedGift] = useState<Gift | null>(null);
  const [selectedCashback, setSelectedCashback] = useState<CashbackGift | null>(null);
  const [giftCount, setGiftCount] = useState<number>(1);
  const [showQuantityPicker, setShowQuantityPicker] = useState<boolean>(false);
  const [apiSvgaGifts, setApiSvgaGifts] = useState<Gift[]>([]);
  const [apiSvgaLoading, setApiSvgaLoading] = useState<boolean>(false);
  const [apiSvgaError, setApiSvgaError] = useState<string | null>(null);
  const quantityScaleAnim = useRef(new Animated.Value(0)).current;
  const sendPulseAnim = useRef(new Animated.Value(1)).current;

  const {
    managedGifts: persistedGifts,
    giftsInitialized,
  } = useAdminSettings();

  const allGifts = useMemo(() => {
    if (!giftsInitialized) {
      console.log('[GiftPanel] Gifts not initialized yet, using mockGifts');
      return mockGifts;
    }
    const adminGifts = persistedGifts.length > 0 ? persistedGifts : [];
    if (adminGifts.length === 0) {
      console.log('[GiftPanel] No admin gifts, using mockGifts');
      return mockGifts;
    }
    const adminIds = new Set(adminGifts.map(g => g.id));
    const mockOnly = mockGifts.filter(g => !adminIds.has(g.id));
    const merged = [...adminGifts, ...mockOnly];
    console.log('[GiftPanel] allGifts: admin=', adminGifts.length, 'mockOnly=', mockOnly.length, 'total=', merged.length);
    adminGifts.forEach(g => {
      const svga = g.animationFile?.url || g.svgaUrl;
      if (svga) {
        console.log('[GiftPanel] Gift with animation:', g.id, g.name, 'svga:', svga.substring(0, 80));
      }
    });
    return merged;
  }, [persistedGifts, giftsInitialized]);

  const loadApiSvgaGifts = useCallback(async () => {
    setApiSvgaLoading(true);
    setApiSvgaError(null);
    try {
      const data = await listGifts({ limit: 100 });
      const mappedGifts = data.items.map(mapApiGiftToGift);
      setApiSvgaGifts(mappedGifts);
      console.log('[GiftPanel] API gifts loaded:', mappedGifts.length);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load gifts';
      setApiSvgaError(message);
      setApiSvgaGifts([]);
      console.log('[GiftPanel] API gifts error:', message);
    } finally {
      setApiSvgaLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!visible || !isApiSvgaTab(selectedCategory)) {
      return;
    }
    void loadApiSvgaGifts();
  }, [visible, selectedCategory, loadApiSvgaGifts]);

  const filteredGifts = useMemo(() => {
    if (selectedCategory === 'funny') {
      return apiSvgaGifts;
    }
    if (selectedCategory === 'romantic') {
      return apiSvgaGifts.filter(g => g.category === 'romantic');
    }
    return allGifts.filter(g => g.category === selectedCategory);
  }, [allGifts, selectedCategory, apiSvgaGifts]);

  const totalCost = selectedGift ? selectedGift.price * giftCount : 0;
  const canAfford = totalCost <= balanceCoins;

  useEffect(() => {
    if (showQuantityPicker) {
      Animated.spring(quantityScaleAnim, {
        toValue: 1,
        tension: 120,
        friction: 8,
        useNativeDriver: true,
      }).start();
    } else {
      quantityScaleAnim.setValue(0);
    }
  }, [showQuantityPicker, quantityScaleAnim]);

  const handleSelectGift = useCallback((gift: Gift) => {
    setSelectedGift(gift);
    setSelectedCashback(null);
    setGiftCount(1);
    setShowQuantityPicker(true);
  }, []);

  const handleQuickAmount = useCallback((amount: number) => {
    setGiftCount(amount);
    Animated.sequence([
      Animated.timing(sendPulseAnim, { toValue: 1.1, duration: 100, useNativeDriver: true }),
      Animated.timing(sendPulseAnim, { toValue: 1, duration: 100, useNativeDriver: true }),
    ]).start();
  }, [sendPulseAnim]);

  const handleIncrement = useCallback(() => {
    setGiftCount(prev => prev + 1);
  }, []);

  const handleDecrement = useCallback(() => {
    setGiftCount(prev => Math.max(1, prev - 1));
  }, []);

  const handleSend = useCallback(() => {
    if (selectedCategory === 'cashback' && selectedCashback) {
      console.log('[GiftPanel] Sending cashback gift:', selectedCashback.name);
      onSendCashback?.(selectedCashback);
      setSelectedCashback(null);
      return;
    }
    if (selectedGift && canAfford) {
      console.log('[GiftPanel] Sending gift:', selectedGift.name, 'x', giftCount, 'id:', selectedGift.id, 'svgaUrl:', selectedGift.svgaUrl, 'animFile:', JSON.stringify(selectedGift.animationFile), 'pngUrl:', selectedGift.pngUrl);
      onSend(selectedGift, giftCount);
      setSelectedGift(null);
      setGiftCount(1);
      setShowQuantityPicker(false);
    } else {
      console.log('[GiftPanel] Cannot send - selectedGift:', !!selectedGift, 'canAfford:', canAfford);
    }
  }, [selectedGift, selectedCashback, selectedCategory, onSend, onSendCashback, giftCount, canAfford]);

  const renderGiftIcon = useCallback((item: Gift, size = 42) => {
    const svgaUrl = getGiftSvgaUrl(item);
    if (svgaUrl) {
      return <GiftSvgaPreview gift={item} size={size} />;
    }
    if (item.pngUrl) {
      return <Image source={{ uri: item.pngUrl }} style={[styles.giftPng, { width: size, height: size }]} resizeMode="contain" />;
    }
    return <Text style={styles.giftIcon}>{item.icon}</Text>;
  }, []);

  const hasSvga = useCallback((item: Gift): boolean => giftHasSvga(item), []);

  const renderGift = useCallback(({ item }: { item: Gift }) => (
    <TouchableOpacity
      style={[styles.giftItem, selectedGift?.id === item.id && styles.giftItemSelected]}
      onPress={() => handleSelectGift(item)}
      activeOpacity={0.7}
    >
      <View style={styles.giftIconWrap}>
        {renderGiftIcon(item)}
        {hasSvga(item) && (
          <View style={styles.svgaBadge}>
            <Film size={8} color="#00D4FF" />
          </View>
        )}
      </View>
      <Text style={styles.giftName} numberOfLines={2} ellipsizeMode="tail">{item.name || 'Gift'}</Text>
      <View style={styles.priceRow}>
        <Text style={styles.coinIcon}>💰</Text>
        <Text style={styles.giftPrice}>{item.price.toLocaleString()}</Text>
      </View>
    </TouchableOpacity>
  ), [selectedGift, handleSelectGift, renderGiftIcon, hasSvga]);

  const renderQuantityGiftIcon = useCallback(() => {
    if (!selectedGift) return null;
    if (getGiftSvgaUrl(selectedGift)) {
      return <GiftSvgaPreview gift={selectedGift} size={48} />;
    }
    if (selectedGift.pngUrl) {
      return <Image source={{ uri: selectedGift.pngUrl }} style={styles.quantityGiftPng} resizeMode="contain" />;
    }
    return <Text style={styles.quantityGiftEmoji}>{selectedGift.icon}</Text>;
  }, [selectedGift]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={styles.backdrop} onPress={onClose} activeOpacity={1}>
        <View style={styles.panel}>
          <View style={styles.handle} />
          <View style={styles.panelTitleRow}>
            <GiftBox3D size={28} animated={false} />
            <Text style={styles.panelTitle}>Send Gift</Text>
          </View>
          {seats && seats.length > 0 && (
            <View style={styles.seatSelectorWrap}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.seatSelectorScroll}
              >
                {seats.filter(s => s.user).map(seat => {
                  const isHostSeat = hostId ? seat.user!.id === hostId : seat.index === 0;
                  const isSelected = isMulti
                    ? selectedTargetIds.has(seat.user!.id)
                    : targetUser?.id === seat.user!.id;
                  return (
                    <TouchableOpacity
                      key={seat.index}
                      style={styles.seatChip}
                      onPress={() => {
                        if (isMulti) {
                          onToggleTarget?.(seat.user!);
                          console.log('[GiftPanel] Toggle recipient:', seat.user!.name);
                        } else {
                          onSelectTarget?.(seat.user!);
                          console.log('[GiftPanel] Recipient selected:', seat.user!.name);
                        }
                      }}
                      activeOpacity={0.7}
                      testID={`gift-recipient-${seat.index}`}
                    >
                      <View style={[styles.seatChipAvatarWrap, isSelected && styles.seatChipAvatarWrapActive]}>
                        <Image source={{ uri: seat.user!.avatar }} style={styles.seatChipAvatar} />
                        <View style={[styles.seatChipBadge, isHostSeat && styles.seatChipBadgeHost]}>
                          {isHostSeat ? (
                            <Text style={styles.seatChipBadgeText}>H</Text>
                          ) : (
                            <Text style={styles.seatChipBadgeText}>{seat.index + 1}</Text>
                          )}
                        </View>
                        {isMulti && isSelected && (
                          <View style={styles.seatChipCheck}>
                            <Text style={styles.seatChipCheckText}>✓</Text>
                          </View>
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
              {isMulti ? (
                (targetUsers && targetUsers.length > 0) && (
                  <View style={styles.seatSelectorHint}>
                    <Text style={styles.seatSelectorHintText} numberOfLines={1}>
                      To: <Text style={styles.seatSelectorHintName}>
                        {targetUsers.length === 1
                          ? targetUsers[0].name
                          : `${targetUsers.length} recipients`}
                      </Text>
                    </Text>
                  </View>
                )
              ) : (
                targetUser && (
                  <View style={styles.seatSelectorHint}>
                    <Text style={styles.seatSelectorHintText} numberOfLines={1}>
                      To: <Text style={styles.seatSelectorHintName}>{targetUser.name}</Text>
                    </Text>
                  </View>
                )
              )}
            </View>
          )}
          <View style={styles.categoryRow}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryScroll}>
              {categories.map(cat => (
                <TouchableOpacity
                  key={cat}
                  style={[styles.categoryTab, selectedCategory === cat && styles.categoryTabActive]}
                  onPress={() => { setSelectedCategory(cat); setShowQuantityPicker(false); }}
                >
                  <Text style={[styles.categoryText, selectedCategory === cat && styles.categoryTextActive]}>
                    {categoryLabels[cat]}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
          {selectedCategory === 'cashback' ? (
            <FlatList
              data={mockCashbackGifts}
              renderItem={({ item }: { item: CashbackGift }) => (
                <TouchableOpacity
                  style={[styles.cashbackItem, selectedCashback?.id === item.id && styles.cashbackItemSelected]}
                  onPress={() => { setSelectedCashback(item); setSelectedGift(null); setShowQuantityPicker(false); }}
                  activeOpacity={0.7}
                >
                  <LinearGradient
                    colors={item.type === 'global' ? ['#B8860B', '#DAA520'] : ['#2A1260', '#1E1045']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.cashbackGrad}
                  >
                    <Text style={styles.cashbackIcon}>{item.icon}</Text>
                    <View style={styles.cashbackInfo}>
                      <Text style={styles.cashbackName}>{item.name}</Text>
                      <View style={styles.cashbackMeta}>
                        <View style={[styles.cashbackTypeBadge, item.type === 'global' && styles.cashbackTypeGlobal]}>
                          <Text style={styles.cashbackTypeText}>
                            {item.type === 'global' ? '🌍 All Broadcasts' : '📍 This Room'}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.cashbackCoinsRow}>
                        <Coins size={11} color="#FFD700" />
                        <Text style={styles.cashbackPool}>{item.coinPool.toLocaleString()} coins</Text>
                      </View>
                    </View>
                    <View style={styles.cashbackPriceTag}>
                      <Text style={styles.cashbackPriceIcon}>💰</Text>
                      <Text style={styles.cashbackPrice}>{item.price}</Text>
                    </View>
                  </LinearGradient>
                </TouchableOpacity>
              )}
              keyExtractor={item => item.id}
              contentContainerStyle={styles.cashbackList}
            />
          ) : (
            <FlatList
              key={`gifts-grid-${selectedCategory}`}
              data={filteredGifts}
              renderItem={renderGift}
              keyExtractor={item => item.id}
              numColumns={4}
              contentContainerStyle={styles.giftGrid}
              columnWrapperStyle={styles.giftRow}
              ListEmptyComponent={
                isApiSvgaTab(selectedCategory) && apiSvgaLoading ? (
                  <View style={styles.emptyGifts}>
                    <ActivityIndicator size="large" color={Colors.primary} />
                    <Text style={styles.emptyGiftsText}>Loading SVGA gifts...</Text>
                  </View>
                ) : isApiSvgaTab(selectedCategory) && apiSvgaError ? (
                  <View style={styles.emptyGifts}>
                    <Text style={styles.emptyGiftsText}>Could not load gifts</Text>
                    <Text style={styles.emptyGiftsSubtext}>{apiSvgaError}</Text>
                    <TouchableOpacity style={styles.retryBtn} onPress={() => { void loadApiSvgaGifts(); }}>
                      <Text style={styles.retryText}>Retry</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.emptyGifts}>
                    <Text style={styles.emptyGiftsText}>
                      {isApiSvgaTab(selectedCategory) ? 'No SVGA gifts yet' : 'No gifts in this category yet'}
                    </Text>
                    <Text style={styles.emptyGiftsSubtext}>
                      {isApiSvgaTab(selectedCategory)
                        ? 'Upload animated gifts from the Admin Panel'
                        : 'Add gifts from the Admin Panel'}
                    </Text>
                  </View>
                )
              }
            />
          )}

          {showQuantityPicker && selectedGift && (
            <Animated.View style={[styles.quantitySection, { transform: [{ scale: quantityScaleAnim }] }]}>
              <View style={styles.quantityHeader}>
                <View style={styles.quantityTitleRow}>
                  {renderQuantityGiftIcon()}
                  <Text style={styles.quantityTitle}>{selectedGift.name}</Text>
                </View>
                <Text style={styles.quantityValue}>
                  💰 {selectedGift.price} each
                </Text>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickAmounts}>
                {QUICK_AMOUNTS.map(amount => (
                  <TouchableOpacity
                    key={amount}
                    style={[styles.quickBtn, giftCount === amount && styles.quickBtnActive]}
                    onPress={() => handleQuickAmount(amount)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.quickBtnText, giftCount === amount && styles.quickBtnTextActive]}>
                      {amount === 143 ? '❤️ 143' : amount === 520 ? '💕 520' : amount === 1314 ? '💘 1314' : `x${amount}`}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <View style={styles.counterRow}>
                <TouchableOpacity style={styles.counterBtn} onPress={handleDecrement} activeOpacity={0.7}>
                  <Minus size={16} color="#FFF" />
                </TouchableOpacity>
                <View style={styles.countDisplay}>
                  <Text style={styles.countText}>{giftCount}</Text>
                </View>
                <TouchableOpacity style={styles.counterBtn} onPress={handleIncrement} activeOpacity={0.7}>
                  <Plus size={16} color="#FFF" />
                </TouchableOpacity>
                <View style={styles.totalCostTag}>
                  <Text style={styles.totalLabel}>Total:</Text>
                  <Text style={styles.totalIcon}>💰</Text>
                  <Text style={[styles.totalAmount, !canAfford && styles.totalAmountRed]}>
                    {totalCost.toLocaleString()}
                  </Text>
                </View>
              </View>
            </Animated.View>
          )}

          <View style={[styles.bottomBar, { paddingBottom: bottomInset + 16 }]}>
            <View style={styles.balanceRow}>
              <Text style={styles.balanceLabel}>Balance: </Text>
              <Text style={styles.coinEmoji}>💰</Text>
              <Text style={styles.balanceAmount}>{balanceCoins.toLocaleString()}</Text>
            </View>
            <Animated.View style={{ transform: [{ scale: sendPulseAnim }] }}>
              <TouchableOpacity
                style={[
                  styles.sendBtn,
                  (!selectedGift && !selectedCashback) && styles.sendBtnDisabled,
                  selectedGift && !canAfford && styles.sendBtnCantAfford,
                ]}
                onPress={handleSend}
                disabled={(!selectedGift && !selectedCashback) || (selectedGift != null && !canAfford)}
              >
                <LinearGradient
                  colors={canAfford ? ['#FF2D55', '#FF6B8A'] : ['#555', '#666']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.sendBtnGrad}
                >
                  <Text style={styles.sendText}>
                    {selectedCategory === 'cashback'
                      ? 'Send Cashback'
                      : giftCount > 1
                      ? `Send x${giftCount}`
                      : 'Send'}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            </Animated.View>
          </View>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

export default React.memo(GiftPanel);

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  panel: {
    backgroundColor: Colors.darkSurface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 10,
    maxHeight: 560,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.darkBorder,
    alignSelf: 'center',
    marginBottom: 10,
  },
  panelTitleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 8,
    marginBottom: 12,
  },
  panelTitle: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '700' as const,
    textAlign: 'center' as const,
  },
  seatSelectorWrap: {
    marginBottom: 10,
    paddingHorizontal: 12,
  },
  seatSelectorScroll: {
    gap: 10,
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  seatChip: {
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  seatChipAvatarWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: 'rgba(255,45,85,0.5)',
    padding: 1,
    position: 'relative' as const,
  },
  seatChipAvatarWrapActive: {
    borderColor: '#FF2D55',
    shadowColor: '#FF2D55',
    shadowOpacity: 0.8,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
  seatChipAvatar: {
    width: '100%',
    height: '100%',
    borderRadius: 20,
  },
  seatChipBadge: {
    position: 'absolute' as const,
    bottom: -2,
    right: -2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#C147E9',
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: Colors.darkSurface,
  },
  seatChipBadgeHost: {
    backgroundColor: '#FF6B8A',
  },
  seatChipCheck: {
    position: 'absolute' as const,
    top: -4,
    left: -4,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#34C759',
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderWidth: 1.5,
    borderColor: Colors.darkSurface,
  },
  seatChipCheckText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '800' as const,
  },
  seatChipBadgeText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '800' as const,
  },
  seatSelectorHint: {
    marginTop: 6,
    alignItems: 'center' as const,
  },
  seatSelectorHintText: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '600' as const,
  },
  seatSelectorHintName: {
    color: '#FF6B8A',
    fontWeight: '800' as const,
  },
  categoryRow: {
    marginBottom: 14,
  },
  categoryScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  categoryTab: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: Colors.darkCard,
  },
  categoryTabActive: {
    backgroundColor: Colors.primary,
  },
  categoryText: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '600' as const,
  },
  categoryTextActive: {
    color: '#FFF',
  },
  giftGrid: {
    paddingHorizontal: 12,
  },
  giftRow: {
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  giftItem: {
    width: '23%',
    alignItems: 'center',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'transparent',
    position: 'relative',
  },
  giftItemSelected: {
    borderColor: Colors.primary,
    backgroundColor: 'rgba(255,45,85,0.12)',
  },
  giftIconWrap: {
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginBottom: 5,
  },
  giftIcon: {
    fontSize: 32,
  },
  giftPng: {
    width: 42,
    height: 42,
    borderRadius: 6,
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
  giftName: {
    color: Colors.text,
    fontSize: 12,
    fontWeight: '600' as const,
    textAlign: 'center' as const,
    marginBottom: 2,
    width: '100%',
    minHeight: 16,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 2,
  },
  coinIcon: {
    fontSize: 12,
  },
  giftPrice: {
    color: Colors.accent,
    fontSize: 11,
    fontWeight: '700' as const,
  },
  emptyGifts: {
    alignItems: 'center',
    paddingVertical: 30,
    gap: 6,
  },
  emptyGiftsText: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '600' as const,
  },
  emptyGiftsSubtext: {
    color: Colors.textMuted,
    fontSize: 12,
  },
  retryBtn: {
    marginTop: 12,
    backgroundColor: Colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 14,
  },
  retryText: {
    color: '#FFF',
    fontWeight: '700' as const,
    fontSize: 13,
  },
  quantitySection: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 0.5,
    borderTopColor: Colors.darkBorder,
    backgroundColor: 'rgba(255,45,85,0.04)',
  },
  quantityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  quantityTitleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  quantityGiftPng: {
    width: 24,
    height: 24,
    borderRadius: 4,
  },
  quantityGiftEmoji: {
    fontSize: 18,
  },
  quantityTitle: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '700' as const,
  },
  quantityValue: {
    color: Colors.accent,
    fontSize: 12,
    fontWeight: '600' as const,
  },
  quickAmounts: {
    gap: 6,
    paddingBottom: 8,
  },
  quickBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: Colors.darkCard,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  quickBtnActive: {
    backgroundColor: 'rgba(255,45,85,0.18)',
    borderColor: '#FF2D55',
  },
  quickBtnText: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '700' as const,
  },
  quickBtnTextActive: {
    color: '#FF2D55',
  },
  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  counterBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.darkCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countDisplay: {
    minWidth: 50,
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  countText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '800' as const,
  },
  totalCostTag: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 'auto',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  totalLabel: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    fontWeight: '600' as const,
  },
  totalIcon: {
    fontSize: 12,
  },
  totalAmount: {
    color: '#FFD700',
    fontSize: 14,
    fontWeight: '800' as const,
  },
  totalAmountRed: {
    color: '#FF3B30',
  },
  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    borderTopWidth: 0.5,
    borderTopColor: Colors.darkBorder,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  balanceLabel: {
    color: Colors.textSecondary,
    fontSize: 13,
  },
  coinEmoji: {
    fontSize: 12,
  },
  balanceAmount: {
    color: Colors.accent,
    fontSize: 15,
    fontWeight: '700' as const,
    marginLeft: 3,
  },
  sendBtn: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  sendBtnGrad: {
    paddingHorizontal: 28,
    paddingVertical: 10,
    borderRadius: 20,
  },
  sendBtnDisabled: {
    opacity: 0.4,
  },
  sendBtnCantAfford: {
    opacity: 0.5,
  },
  sendText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700' as const,
  },
  cashbackList: {
    paddingHorizontal: 12,
    gap: 8,
    paddingBottom: 8,
  },
  cashbackItem: {
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  cashbackItemSelected: {
    borderColor: '#FFD700',
  },
  cashbackGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    gap: 12,
  },
  cashbackIcon: {
    fontSize: 32,
  },
  cashbackInfo: {
    flex: 1,
    gap: 3,
  },
  cashbackName: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700' as const,
  },
  cashbackMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cashbackTypeBadge: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  cashbackTypeGlobal: {
    backgroundColor: 'rgba(255,215,0,0.2)',
    borderWidth: 0.5,
    borderColor: 'rgba(255,215,0,0.3)',
  },
  cashbackTypeText: {
    color: '#FFD700',
    fontSize: 9,
    fontWeight: '600' as const,
  },
  cashbackCoinsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cashbackPool: {
    color: '#FFD700',
    fontSize: 12,
    fontWeight: '700' as const,
  },
  cashbackPriceTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  cashbackPriceIcon: {
    fontSize: 12,
  },
  cashbackPrice: {
    color: '#FFD700',
    fontSize: 13,
    fontWeight: '800' as const,
  },
});
