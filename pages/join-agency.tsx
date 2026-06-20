import React, { useState, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput,
  StatusBar, Alert, Animated, Dimensions, KeyboardAvoidingView, Platform, Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import {
  ArrowLeft, Search, Building2, Users, Star, ChevronRight,
  Shield, Zap, Crown, CheckCircle, Lock, XCircle, Sparkles,
  TrendingUp, Award, UserPlus,
} from 'lucide-react-native';
import Colors from '../constants/colors';
import { mockAgencies } from '../mocks/data';
import { Agency, AgencyJoinStatus } from '../types';
import type { RootStackParamList } from '../types/navigation';

type JoinAgencyNavigation = NativeStackNavigationProp<RootStackParamList, 'JoinAgency'>;

const { width } = Dimensions.get('window');

const TIER_CONFIG: Record<string, { colors: [string, string]; icon: typeof Crown; label: string }> = {
  bronze: { colors: ['#CD7F32', '#A0522D'], icon: Shield, label: 'Bronze' },
  silver: { colors: ['#C0C0C0', '#A8A8A8'], icon: Star, label: 'Silver' },
  gold: { colors: ['#FFD700', '#FFA500'], icon: Crown, label: 'Gold' },
  diamond: { colors: ['#00D4FF', '#7B61FF'], icon: Sparkles, label: 'Diamond' },
};

export default function JoinAgencyScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<JoinAgencyNavigation>();
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [agencyCode, setAgencyCode] = useState<string>('');
  const [joinStatus, setJoinStatus] = useState<Record<string, AgencyJoinStatus>>({});
  const [selectedAgency, setSelectedAgency] = useState<Agency | null>(null);
  const [showCodeInput, setShowCodeInput] = useState<boolean>(false);
  const slideAnim = useRef(new Animated.Value(0)).current;

  const filteredAgencies = searchQuery
    ? mockAgencies.filter(a =>
        a.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        a.ownerName.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : mockAgencies;

  const handleJoinByCode = useCallback(() => {
    if (!agencyCode.trim()) {
      Alert.alert('Enter Code', 'Please enter an agency invitation code.');
      return;
    }
    const found = mockAgencies.find(a => a.code.toLowerCase() === agencyCode.trim().toLowerCase());
    if (found) {
      if (!found.isOpen) {
        Alert.alert('Agency Full', `${found.name} is currently not accepting new members.`);
        return;
      }
      Alert.alert(
        'Join Agency',
        `Do you want to join "${found.name}"?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Join',
            onPress: () => {
              setJoinStatus(prev => ({ ...prev, [found.id]: 'pending' }));
              Alert.alert('Request Sent!', `Your request to join ${found.name} has been submitted. You'll be notified when accepted.`);
              setAgencyCode('');
              console.log('[Agency] Join request sent via code:', found.id);
            },
          },
        ]
      );
    } else {
      Alert.alert('Invalid Code', 'No agency found with this code. Please check and try again.');
    }
  }, [agencyCode]);

  const handleJoinAgency = useCallback((agency: Agency) => {
    if (!agency.isOpen) {
      Alert.alert('Not Available', `${agency.name} is currently full and not accepting new members.`);
      return;
    }
    const status = joinStatus[agency.id];
    if (status === 'pending') {
      Alert.alert('Already Applied', 'Your request is being reviewed.');
      return;
    }
    if (status === 'member') {
      Alert.alert('Already a Member', `You're already a member of ${agency.name}.`);
      return;
    }
    Alert.alert(
      'Join Agency',
      `Join "${agency.name}" by ${agency.ownerName}?\n\nCommission: ${agency.commissionRate}%\nMembers: ${agency.memberCount}/${agency.maxMembers}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Join Now',
          onPress: () => {
            setJoinStatus(prev => ({ ...prev, [agency.id]: 'pending' }));
            Alert.alert('Request Sent!', `Your request to join ${agency.name} has been submitted!`);
            console.log('[Agency] Join request sent:', agency.id);
          },
        },
      ]
    );
  }, [joinStatus]);

  const handleSelectAgency = useCallback((agency: Agency) => {
    setSelectedAgency(agency);
    Animated.spring(slideAnim, {
      toValue: 1,
      useNativeDriver: true,
      tension: 50,
      friction: 9,
    }).start();
  }, [slideAnim]);

  const handleCloseDetail = useCallback(() => {
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => setSelectedAgency(null));
  }, [slideAnim]);

  const formatNumber = (num: number): string => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(0)}K`;
    return num.toString();
  };

  const renderAgencyCard = (agency: Agency) => {
    const tier = TIER_CONFIG[agency.tier] ?? TIER_CONFIG.bronze;
    const status = joinStatus[agency.id] ?? 'none';
    const TierIcon = tier.icon;

    return (
      <TouchableOpacity
        key={agency.id}
        style={styles.agencyCard}
        onPress={() => handleSelectAgency(agency)}
        activeOpacity={0.8}
        testID={`agency-card-${agency.id}`}
      >
        <View style={styles.agencyCardHeader}>
          <Image source={{ uri: agency.logo }} style={styles.agencyLogo} />
          <View style={styles.agencyCardInfo}>
            <View style={styles.agencyNameRow}>
              <Text style={styles.agencyName} numberOfLines={1}>{agency.name}</Text>
              <View style={[styles.tierBadge, { backgroundColor: tier.colors[0] + '25' }]}>
                <TierIcon size={10} color={tier.colors[0]} />
                <Text style={[styles.tierBadgeText, { color: tier.colors[0] }]}>{tier.label}</Text>
              </View>
            </View>
            <Text style={styles.agencyOwner}>by {agency.ownerName}</Text>
            <View style={styles.agencyMetaRow}>
              <View style={styles.agencyMetaItem}>
                <Users size={11} color={Colors.textMuted} />
                <Text style={styles.agencyMetaText}>{agency.memberCount}/{agency.maxMembers}</Text>
              </View>
              <View style={styles.agencyMetaItem}>
                <TrendingUp size={11} color={Colors.textMuted} />
                <Text style={styles.agencyMetaText}>{agency.commissionRate}%</Text>
              </View>
              <View style={styles.agencyMetaItem}>
                <Star size={11} color="#FFD700" />
                <Text style={styles.agencyMetaText}>{agency.rating}</Text>
              </View>
            </View>
          </View>
          {!agency.isOpen ? (
            <View style={styles.closedBadge}>
              <Lock size={12} color={Colors.textMuted} />
              <Text style={styles.closedBadgeText}>Full</Text>
            </View>
          ) : status === 'pending' ? (
            <View style={styles.pendingBadge}>
              <Text style={styles.pendingBadgeText}>Pending</Text>
            </View>
          ) : status === 'member' ? (
            <View style={styles.memberBadge}>
              <CheckCircle size={12} color="#34C759" />
              <Text style={styles.memberBadgeText}>Joined</Text>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.joinBtn}
              onPress={() => handleJoinAgency(agency)}
              testID={`join-btn-${agency.id}`}
            >
              <LinearGradient
                colors={['#FF2D55', '#FF6B8A']}
                style={styles.joinBtnGrad}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                <UserPlus size={14} color="#FFF" />
                <Text style={styles.joinBtnText}>Join</Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const renderAgencyDetail = () => {
    if (!selectedAgency) return null;
    const tier = TIER_CONFIG[selectedAgency.tier] ?? TIER_CONFIG.bronze;
    const TierIcon = tier.icon;
    const status = joinStatus[selectedAgency.id] ?? 'none';

    return (
      <Animated.View
        style={[
          styles.detailOverlay,
          {
            opacity: slideAnim,
            transform: [{
              translateY: slideAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [300, 0],
              }),
            }],
          },
        ]}
      >
        <View style={[styles.detailSheet, { paddingBottom: insets.bottom + 20 }]}>
          <View style={styles.detailHandle} />
          <TouchableOpacity style={styles.detailClose} onPress={handleCloseDetail}>
            <XCircle size={24} color={Colors.textMuted} />
          </TouchableOpacity>

          <View style={styles.detailHeader}>
            <Image source={{ uri: selectedAgency.logo }} style={styles.detailLogo} />
            <View style={styles.detailHeaderInfo}>
              <Text style={styles.detailName}>{selectedAgency.name}</Text>
              <View style={[styles.tierBadgeLarge, { backgroundColor: tier.colors[0] + '20' }]}>
                <TierIcon size={14} color={tier.colors[0]} />
                <Text style={[styles.tierBadgeLargeText, { color: tier.colors[0] }]}>{tier.label} Agency</Text>
              </View>
            </View>
          </View>

          <Text style={styles.detailDesc}>{selectedAgency.description}</Text>

          <View style={styles.detailStats}>
            <View style={styles.detailStatItem}>
              <Text style={styles.detailStatValue}>{selectedAgency.memberCount}</Text>
              <Text style={styles.detailStatLabel}>Members</Text>
            </View>
            <View style={styles.detailStatDivider} />
            <View style={styles.detailStatItem}>
              <Text style={[styles.detailStatValue, { color: '#34C759' }]}>{selectedAgency.commissionRate}%</Text>
              <Text style={styles.detailStatLabel}>Commission</Text>
            </View>
            <View style={styles.detailStatDivider} />
            <View style={styles.detailStatItem}>
              <Text style={[styles.detailStatValue, { color: '#FFD700' }]}>{selectedAgency.rating}</Text>
              <Text style={styles.detailStatLabel}>Rating</Text>
            </View>
            <View style={styles.detailStatDivider} />
            <View style={styles.detailStatItem}>
              <Text style={[styles.detailStatValue, { color: Colors.accent }]}>{formatNumber(selectedAgency.totalEarnings)}</Text>
              <Text style={styles.detailStatLabel}>Earned</Text>
            </View>
          </View>

          <View style={styles.detailOwnerRow}>
            <Image source={{ uri: selectedAgency.ownerAvatar }} style={styles.detailOwnerAvatar} />
            <View style={{ flex: 1 }}>
              <Text style={styles.detailOwnerLabel}>Agency Owner</Text>
              <Text style={styles.detailOwnerName}>{selectedAgency.ownerName}</Text>
            </View>
          </View>

          <Text style={styles.benefitsTitle}>Member Benefits</Text>
          {selectedAgency.benefits.map((benefit, idx) => (
            <View key={idx} style={styles.benefitRow}>
              <CheckCircle size={16} color="#34C759" />
              <Text style={styles.benefitText}>{benefit}</Text>
            </View>
          ))}

          {!selectedAgency.isOpen ? (
            <View style={styles.detailClosedBtn}>
              <Lock size={18} color={Colors.textMuted} />
              <Text style={styles.detailClosedText}>Agency is full — not accepting members</Text>
            </View>
          ) : status === 'pending' ? (
            <View style={styles.detailPendingBtn}>
              <Text style={styles.detailPendingText}>Request Pending — We'll notify you</Text>
            </View>
          ) : status === 'member' ? (
            <View style={styles.detailMemberBtn}>
              <CheckCircle size={18} color="#34C759" />
              <Text style={styles.detailMemberText}>You're a member!</Text>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.detailJoinBtn}
              onPress={() => {
                handleCloseDetail();
                setTimeout(() => handleJoinAgency(selectedAgency), 300);
              }}
              testID="detail-join-btn"
            >
              <LinearGradient
                colors={['#FF2D55', '#FF6B8A']}
                style={styles.detailJoinGrad}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                <UserPlus size={20} color="#FFF" />
                <Text style={styles.detailJoinText}>Join This Agency</Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
        </View>
      </Animated.View>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      <LinearGradient
        colors={['#1A0A30', '#0D0D2B', '#0B0B1A']}
        style={[styles.header, { paddingTop: insets.top }]}
      >
        <View style={styles.headerRow}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <ArrowLeft size={22} color="#FFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Join Agency</Text>
          <View style={{ width: 40 }} />
        </View>
      </LinearGradient>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.content}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <TouchableOpacity
            style={styles.codeCard}
            onPress={() => setShowCodeInput(!showCodeInput)}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={['#1C1C3A', '#14142B']}
              style={styles.codeCardGrad}
            >
              <View style={styles.codeCardLeft}>
                <View style={styles.codeIconWrap}>
                  <Zap size={22} color="#FFD700" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.codeCardTitle}>Have an Invitation Code?</Text>
                  <Text style={styles.codeCardDesc}>Enter your code to join instantly</Text>
                </View>
              </View>
              <ChevronRight size={18} color={Colors.textMuted} style={{
                transform: [{ rotate: showCodeInput ? '90deg' : '0deg' }],
              }} />
            </LinearGradient>
          </TouchableOpacity>

          {showCodeInput && (
            <View style={styles.codeInputSection}>
              <View style={styles.codeInputRow}>
                <TextInput
                  style={styles.codeInput}
                  placeholder="Enter agency code..."
                  placeholderTextColor={Colors.textMuted}
                  value={agencyCode}
                  onChangeText={setAgencyCode}
                  autoCapitalize="characters"
                  testID="agency-code-input"
                />
                <TouchableOpacity style={styles.codeSubmitBtn} onPress={handleJoinByCode}>
                  <LinearGradient
                    colors={['#FFD700', '#FFA500']}
                    style={styles.codeSubmitGrad}
                  >
                    <Text style={styles.codeSubmitText}>Join</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            </View>
          )}

          <View style={styles.searchSection}>
            <View style={styles.searchBar}>
              <Search size={16} color={Colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search agencies..."
                placeholderTextColor={Colors.textMuted}
                value={searchQuery}
                onChangeText={setSearchQuery}
                testID="agency-search-input"
              />
              {searchQuery ? (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <XCircle size={16} color={Colors.textMuted} />
                </TouchableOpacity>
              ) : null}
            </View>
          </View>

          <View style={styles.featuredSection}>
            <View style={styles.sectionHeader}>
              <Award size={16} color={Colors.accent} />
              <Text style={styles.sectionTitle}>Featured Agencies</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.featuredScroll}
            >
              {mockAgencies.filter(a => a.tier === 'diamond' || a.tier === 'gold').map(agency => {
                const tier = TIER_CONFIG[agency.tier] ?? TIER_CONFIG.bronze;
                return (
                  <TouchableOpacity
                    key={agency.id}
                    style={styles.featuredCard}
                    onPress={() => handleSelectAgency(agency)}
                    activeOpacity={0.85}
                  >
                    <LinearGradient
                      colors={[tier.colors[0] + '30', tier.colors[1] + '10']}
                      style={styles.featuredGrad}
                    >
                      <Image source={{ uri: agency.logo }} style={styles.featuredLogo} />
                      <Text style={styles.featuredName} numberOfLines={1}>{agency.name}</Text>
                      <View style={styles.featuredMeta}>
                        <Users size={10} color={Colors.textSecondary} />
                        <Text style={styles.featuredMetaText}>{agency.memberCount}</Text>
                        <Text style={[styles.featuredRate, { color: tier.colors[0] }]}>{agency.commissionRate}%</Text>
                      </View>
                    </LinearGradient>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          <View style={styles.allSection}>
            <View style={styles.sectionHeader}>
              <Building2 size={16} color={Colors.info} />
              <Text style={styles.sectionTitle}>
                {searchQuery ? `Results (${filteredAgencies.length})` : 'All Agencies'}
              </Text>
            </View>
            {filteredAgencies.length === 0 ? (
              <View style={styles.emptyState}>
                <Search size={32} color={Colors.textMuted} />
                <Text style={styles.emptyTitle}>No agencies found</Text>
                <Text style={styles.emptyDesc}>Try a different search term</Text>
              </View>
            ) : (
              filteredAgencies.map(renderAgencyCard)
            )}
          </View>

          <View style={styles.helpSection}>
            <LinearGradient
              colors={['#1C1C3A', '#14142B']}
              style={styles.helpCard}
            >
              <Text style={styles.helpTitle}>How Agencies Work</Text>
              <View style={styles.helpRow}>
                <View style={[styles.helpStep, { backgroundColor: '#FF2D5520' }]}>
                  <Text style={styles.helpStepNum}>1</Text>
                </View>
                <Text style={styles.helpText}>Browse agencies or enter an invitation code</Text>
              </View>
              <View style={styles.helpRow}>
                <View style={[styles.helpStep, { backgroundColor: '#FF950020' }]}>
                  <Text style={styles.helpStepNum}>2</Text>
                </View>
                <Text style={styles.helpText}>Send a join request — the owner reviews it</Text>
              </View>
              <View style={styles.helpRow}>
                <View style={[styles.helpStep, { backgroundColor: '#34C75920' }]}>
                  <Text style={styles.helpStepNum}>3</Text>
                </View>
                <Text style={styles.helpText}>Once accepted, earn commissions & enjoy perks!</Text>
              </View>
            </LinearGradient>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {selectedAgency && (
        <TouchableOpacity
          style={styles.detailBackdrop}
          activeOpacity={1}
          onPress={handleCloseDetail}
        >
          {renderAgencyDetail()}
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark,
  },
  header: {
    paddingBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  codeCard: {
    marginTop: 12,
    borderRadius: 16,
    overflow: 'hidden',
  },
  codeCardGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FFD70025',
  },
  codeCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  codeIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#FFD70015',
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeCardTitle: {
    fontSize: 15,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  codeCardDesc: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  codeInputSection: {
    marginTop: 10,
  },
  codeInputRow: {
    flexDirection: 'row',
    gap: 10,
  },
  codeInput: {
    flex: 1,
    backgroundColor: Colors.darkCard,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: Colors.text,
    fontSize: 16,
    fontWeight: '700' as const,
    letterSpacing: 1.5,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  codeSubmitBtn: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  codeSubmitGrad: {
    paddingHorizontal: 24,
    justifyContent: 'center',
    alignItems: 'center',
    height: '100%' as any,
    borderRadius: 14,
  },
  codeSubmitText: {
    color: '#000',
    fontSize: 15,
    fontWeight: '800' as const,
  },
  searchSection: {
    marginTop: 16,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.darkCard,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  searchInput: {
    flex: 1,
    color: Colors.text,
    fontSize: 14,
  },
  featuredSection: {
    marginTop: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  featuredScroll: {
    gap: 10,
    paddingRight: 16,
  },
  featuredCard: {
    width: (width - 52) / 2.5,
    borderRadius: 16,
    overflow: 'hidden',
  },
  featuredGrad: {
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    gap: 8,
  },
  featuredLogo: {
    width: 56,
    height: 56,
    borderRadius: 18,
  },
  featuredName: {
    fontSize: 13,
    fontWeight: '700' as const,
    color: Colors.text,
    textAlign: 'center',
  },
  featuredMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  featuredMetaText: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  featuredRate: {
    fontSize: 12,
    fontWeight: '800' as const,
    marginLeft: 4,
  },
  allSection: {
    marginTop: 24,
  },
  agencyCard: {
    backgroundColor: Colors.darkCard,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  agencyCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  agencyLogo: {
    width: 50,
    height: 50,
    borderRadius: 16,
  },
  agencyCardInfo: {
    flex: 1,
    gap: 3,
  },
  agencyNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  agencyName: {
    fontSize: 15,
    fontWeight: '700' as const,
    color: Colors.text,
    flexShrink: 1,
  },
  tierBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  tierBadgeText: {
    fontSize: 9,
    fontWeight: '800' as const,
  },
  agencyOwner: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  agencyMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 2,
  },
  agencyMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  agencyMetaText: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: '600' as const,
  },
  closedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.05)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  closedBadgeText: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: '600' as const,
  },
  pendingBadge: {
    backgroundColor: '#FF950020',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FF950030',
  },
  pendingBadgeText: {
    fontSize: 11,
    color: '#FF9500',
    fontWeight: '700' as const,
  },
  memberBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#34C75915',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#34C75930',
  },
  memberBadgeText: {
    fontSize: 11,
    color: '#34C759',
    fontWeight: '700' as const,
  },
  joinBtn: {
    borderRadius: 10,
    overflow: 'hidden',
  },
  joinBtnGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  joinBtnText: {
    fontSize: 13,
    fontWeight: '700' as const,
    color: '#FFF',
  },
  emptyState: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 40,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: Colors.textSecondary,
  },
  emptyDesc: {
    fontSize: 13,
    color: Colors.textMuted,
  },
  helpSection: {
    marginTop: 24,
  },
  helpCard: {
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
    gap: 14,
  },
  helpTitle: {
    fontSize: 15,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  helpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  helpStep: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpStepNum: {
    fontSize: 13,
    fontWeight: '800' as const,
    color: Colors.text,
  },
  helpText: {
    fontSize: 13,
    color: Colors.textSecondary,
    flex: 1,
  },
  detailBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  detailOverlay: {
    width: '100%',
  },
  detailSheet: {
    backgroundColor: Colors.darkCard,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '85%',
  },
  detailHandle: {
    width: 36,
    height: 4,
    backgroundColor: Colors.darkBorder,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 12,
  },
  detailClose: {
    position: 'absolute',
    top: 16,
    right: 16,
    zIndex: 1,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 14,
  },
  detailLogo: {
    width: 64,
    height: 64,
    borderRadius: 20,
  },
  detailHeaderInfo: {
    flex: 1,
    gap: 6,
  },
  detailName: {
    fontSize: 20,
    fontWeight: '800' as const,
    color: Colors.text,
  },
  tierBadgeLarge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  tierBadgeLargeText: {
    fontSize: 11,
    fontWeight: '700' as const,
  },
  detailDesc: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 20,
    marginBottom: 16,
  },
  detailStats: {
    flexDirection: 'row',
    backgroundColor: Colors.darkSurface,
    borderRadius: 14,
    paddingVertical: 14,
    marginBottom: 16,
  },
  detailStatItem: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  detailStatValue: {
    fontSize: 17,
    fontWeight: '800' as const,
    color: Colors.text,
  },
  detailStatLabel: {
    fontSize: 10,
    color: Colors.textMuted,
    fontWeight: '500' as const,
  },
  detailStatDivider: {
    width: 0.5,
    backgroundColor: Colors.darkBorder,
  },
  detailOwnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.darkSurface,
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  detailOwnerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  detailOwnerLabel: {
    fontSize: 10,
    color: Colors.textMuted,
  },
  detailOwnerName: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  benefitsTitle: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: Colors.text,
    marginBottom: 10,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  benefitText: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  detailJoinBtn: {
    marginTop: 16,
    borderRadius: 16,
    overflow: 'hidden',
  },
  detailJoinGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: 16,
  },
  detailJoinText: {
    fontSize: 16,
    fontWeight: '800' as const,
    color: '#FFF',
  },
  detailClosedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
    backgroundColor: Colors.darkSurface,
    borderRadius: 16,
    paddingVertical: 16,
  },
  detailClosedText: {
    fontSize: 14,
    color: Colors.textMuted,
    fontWeight: '600' as const,
  },
  detailPendingBtn: {
    alignItems: 'center',
    marginTop: 16,
    backgroundColor: '#FF950015',
    borderRadius: 16,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: '#FF950030',
  },
  detailPendingText: {
    fontSize: 14,
    color: '#FF9500',
    fontWeight: '700' as const,
  },
  detailMemberBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
    backgroundColor: '#34C75915',
    borderRadius: 16,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: '#34C75930',
  },
  detailMemberText: {
    fontSize: 14,
    color: '#34C759',
    fontWeight: '700' as const,
  },
});
