import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Modal, ScrollView,
  Alert, Dimensions, TextInput,Image
} from 'react-native';
import { LinearGradient } from 'react-native-linear-gradient';
import {
  X, Shield, ShieldOff, MicOff, UserX, Ban, Crown,
  Clock, ChevronRight, AlertTriangle, Star, Users, Coins, Frame, CheckCircle2,
} from 'lucide-react-native';
import Colors from '@/constants/colors';
import { User, MuteRecord, BlacklistRecord, AdminRecord } from '@/types';
import LevelBadge from '@/components/LevelBadge';

const { width } = Dimensions.get('window');

export interface AgentActivationPayload {
  userId: string;
  coinsAmount: number;
  enableVip: boolean;
  enableFrame: boolean;
  enableEntryEffect: boolean;
}

interface ModerationPanelProps {
  visible: boolean;
  onClose: () => void;
  targetUser: User | null;
  currentUserRole: 'host' | 'admin' | 'user';
  admins: AdminRecord[];
  mutedUsers: MuteRecord[];
  blacklistedUsers: BlacklistRecord[];
  allUsers: User[];
  onMuteUser: (userId: string, duration: number, unit: 'minutes' | 'hours' | 'days') => void;
  onKickUser: (userId: string) => void;
  onBlacklistUser: (userId: string) => void;
  onRemoveBlacklist: (userId: string) => void;
  onMakeAdmin: (userId: string) => void;
  onRemoveAdmin: (userId: string) => void;
  onMakeHost: (userId: string) => void;
  onAgentActivateUser: (payload: AgentActivationPayload) => void;
}

type PanelView = 'actions' | 'mute_duration' | 'agent_tools';

const MUTE_PRESETS: { label: string; duration: number; unit: 'minutes' | 'hours' | 'days' }[] = [
  { label: '5 min', duration: 5, unit: 'minutes' },
  { label: '15 min', duration: 15, unit: 'minutes' },
  { label: '30 min', duration: 30, unit: 'minutes' },
  { label: '1 hour', duration: 1, unit: 'hours' },
  { label: '6 hours', duration: 6, unit: 'hours' },
  { label: '12 hours', duration: 12, unit: 'hours' },
  { label: '1 day', duration: 1, unit: 'days' },
  { label: '3 days', duration: 3, unit: 'days' },
  { label: '7 days', duration: 7, unit: 'days' },
  { label: '30 days', duration: 30, unit: 'days' },
];

function ModerationPanel({
  visible,
  onClose,
  targetUser,
  currentUserRole,
  admins,
  mutedUsers,
  blacklistedUsers,
  onMuteUser,
  onKickUser,
  onBlacklistUser,
  onRemoveBlacklist,
  onMakeAdmin,
  onRemoveAdmin,
  onMakeHost,
  allUsers,
  onAgentActivateUser,
}: ModerationPanelProps) {
  const [panelView, setPanelView] = useState<PanelView>('actions');
  const [verifyIdInput, setVerifyIdInput] = useState<string>('');
  const [verifiedUser, setVerifiedUser] = useState<User | null>(null);
  const [coinsInput, setCoinsInput] = useState<string>('0');
  const [enableVip, setEnableVip] = useState<boolean>(false);
  const [enableFrame, setEnableFrame] = useState<boolean>(false);
  const [enableEntryEffect, setEnableEntryEffect] = useState<boolean>(false);

  const handleClose = useCallback(() => {
    setPanelView('actions');
    setVerifyIdInput('');
    setVerifiedUser(null);
    setCoinsInput('0');
    setEnableVip(false);
    setEnableFrame(false);
    setEnableEntryEffect(false);
    onClose();
  }, [onClose]);

  if (!targetUser) return null;

  const isTargetAdmin = admins.some(a => a.userId === targetUser.id);
  const isTargetMuted = mutedUsers.some(m => m.userId === targetUser.id);
  const isTargetBlacklisted = blacklistedUsers.some(b => b.userId === targetUser.id);
  const isTargetVip = targetUser.isVip;
  const isHost = currentUserRole === 'host';
  const isAdmin = currentUserRole === 'admin';

  const canMuteTarget = () => {
    if (isHost) return true;
    if (isAdmin && !isTargetVip) return true;
    return false;
  };

  const handleMuteSelect = (duration: number, unit: 'minutes' | 'hours' | 'days') => {
    if (!canMuteTarget()) {
      Alert.alert(
        'Cannot Mute VIP',
        `${targetUser.name} is a VIP user. Only the host can mute VIP users.`,
        [{ text: 'OK' }]
      );
      return;
    }
    onMuteUser(targetUser.id, duration, unit);
    console.log(`Muted ${targetUser.name} for ${duration} ${unit}`);
    handleClose();
  };

  const handleKick = () => {
    Alert.alert(
      'Kick User',
      `Are you sure you want to kick ${targetUser.name} from this room?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Kick',
          style: 'destructive',
          onPress: () => {
            onKickUser(targetUser.id);
            console.log(`Kicked ${targetUser.name}`);
            handleClose();
          },
        },
      ]
    );
  };

  const handleBlacklist = () => {
    if (isTargetBlacklisted) {
      onRemoveBlacklist(targetUser.id);
      console.log(`Removed ${targetUser.name} from blacklist`);
      handleClose();
      return;
    }
    Alert.alert(
      'Blacklist User',
      `Are you sure you want to blacklist ${targetUser.name}? They will not be able to enter this room.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Blacklist',
          style: 'destructive',
          onPress: () => {
            onBlacklistUser(targetUser.id);
            console.log(`Blacklisted ${targetUser.name}`);
            handleClose();
          },
        },
      ]
    );
  };

  const handleMakeAdmin = () => {
    if (isTargetAdmin) {
      Alert.alert(
        'Remove Admin',
        `Remove ${targetUser.name} from admin role?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Remove',
            style: 'destructive',
            onPress: () => {
              onRemoveAdmin(targetUser.id);
              console.log(`Removed admin: ${targetUser.name}`);
              handleClose();
            },
          },
        ]
      );
    } else {
      Alert.alert(
        'Make Admin',
        `Make ${targetUser.name} an admin? They will be able to mute non-VIP users.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Confirm',
            onPress: () => {
              onMakeAdmin(targetUser.id);
              console.log(`Made admin: ${targetUser.name}`);
              handleClose();
            },
          },
        ]
      );
    }
  };

  const handleMakeHost = () => {
    Alert.alert(
      'Transfer Host',
      `Transfer host role to ${targetUser.name}? You will become a regular user.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Transfer',
          style: 'destructive',
          onPress: () => {
            onMakeHost(targetUser.id);
            console.log(`Transferred host to: ${targetUser.name}`);
            handleClose();
          },
        },
      ]
    );
  };

  const handleVerifyUserId = () => {
    const normalizedId = verifyIdInput.trim();
    if (!normalizedId) {
      Alert.alert('ID Required', 'Please enter a user ID before verification.');
      return;
    }

    const matchedUser = allUsers.find(user => user.id === normalizedId);
    if (!matchedUser) {
      setVerifiedUser(null);
      Alert.alert('User Not Found', 'No user was found with this ID. Please verify and try again.');
      return;
    }

    setVerifiedUser(matchedUser);
    console.log('Agent verified user id:', normalizedId, matchedUser.name);
  };

  const handleConfirmAgentActivation = () => {
    if (!verifiedUser) {
      Alert.alert('Verification Needed', 'Please verify a valid user ID first.');
      return;
    }

    const coinsAmount = Number(coinsInput);
    if (!Number.isFinite(coinsAmount) || coinsAmount < 0) {
      Alert.alert('Invalid Coins', 'Enter a valid coins amount (0 or more).');
      return;
    }

    if (!enableVip && !enableFrame && !enableEntryEffect && coinsAmount === 0) {
      Alert.alert('No Activation Selected', 'Select at least one option or add coins to activate.');
      return;
    }

    onAgentActivateUser({
      userId: verifiedUser.id,
      coinsAmount: Math.floor(coinsAmount),
      enableVip,
      enableFrame,
      enableEntryEffect,
    });

    console.log('Agent activation submitted:', {
      userId: verifiedUser.id,
      coinsAmount: Math.floor(coinsAmount),
      enableVip,
      enableFrame,
      enableEntryEffect,
    });

    Alert.alert('Activation Applied', `Settings were activated for ${verifiedUser.name}.`);
    setVerifyIdInput('');
    setVerifiedUser(null);
    setCoinsInput('0');
    setEnableVip(false);
    setEnableFrame(false);
    setEnableEntryEffect(false);
    setPanelView('actions');
  };

  const getMuteTimeLeft = () => {
    const record = mutedUsers.find(m => m.userId === targetUser.id);
    if (!record) return null;
    const remaining = record.expiresAt - Date.now();
    if (remaining <= 0) return null;
    const mins = Math.floor(remaining / 60000);
    if (mins < 60) return `${mins}m left`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h left`;
    return `${Math.floor(hrs / 24)}d left`;
  };

  const renderActions = () => (
    <ScrollView style={styles.actionsScroll} showsVerticalScrollIndicator={false}>
      <View style={styles.userHeader}>
        <View style={styles.userAvatarWrap}>
          <Image source={{ uri: targetUser.avatar }} style={styles.userAvatar} />
          {isTargetVip && (
            <View style={styles.vipIndicator}>
              <Star size={8} color="#000" fill="#FFD700" />
            </View>
          )}
          {isTargetAdmin && (
            <View style={styles.adminIndicator}>
              <Shield size={8} color="#FFF" />
            </View>
          )}
        </View>
        <View style={styles.userInfo}>
          <Text style={styles.userName}>{targetUser.name}</Text>
          <View style={styles.userBadges}>
            <LevelBadge level={targetUser.level} size="tiny" />
            {isTargetVip && (
              <View style={styles.vipTag}>
                <Text style={styles.vipTagText}>VIP {targetUser.vipLevel ?? ''}</Text>
              </View>
            )}
            {isTargetAdmin && (
              <View style={styles.adminTag}>
                <Text style={styles.adminTagText}>Admin</Text>
              </View>
            )}
          </View>
        </View>
      </View>

      {isTargetMuted && (
        <View style={styles.muteStatusBar}>
          <MicOff size={13} color="#FF3B30" />
          <Text style={styles.muteStatusText}>Currently muted</Text>
          <Text style={styles.muteTimeLeft}>{getMuteTimeLeft()}</Text>
        </View>
      )}

      {isTargetVip && isAdmin && (
        <View style={styles.vipWarning}>
          <AlertTriangle size={13} color="#FFD700" />
          <Text style={styles.vipWarningText}>VIP user — only the host can mute this user</Text>
        </View>
      )}

      <Text style={styles.sectionTitle}>Moderation Actions</Text>

      <TouchableOpacity
        style={[styles.actionRow, (!canMuteTarget()) && styles.actionDisabled]}
        onPress={() => {
          if (!canMuteTarget()) {
            Alert.alert('Cannot Mute', `${targetUser.name} is a VIP user. Only the host can mute VIP users.`);
            return;
          }
          setPanelView('mute_duration');
        }}
        activeOpacity={0.7}
      >
        <View style={[styles.actionIconWrap, { backgroundColor: 'rgba(255,59,48,0.15)' }]}>
          <MicOff size={18} color="#FF3B30" />
        </View>
        <View style={styles.actionMeta}>
          <Text style={styles.actionTitle}>
            {isTargetMuted ? 'Change Mute Duration' : 'Mute User'}
          </Text>
          <Text style={styles.actionDesc}>Prevent user from speaking</Text>
        </View>
        <ChevronRight size={16} color={Colors.textMuted} />
      </TouchableOpacity>

      {isHost && (
        <TouchableOpacity style={styles.actionRow} onPress={handleKick} activeOpacity={0.7}>
          <View style={[styles.actionIconWrap, { backgroundColor: 'rgba(255,149,0,0.15)' }]}>
            <UserX size={18} color="#FF9500" />
          </View>
          <View style={styles.actionMeta}>
            <Text style={styles.actionTitle}>Kick User</Text>
            <Text style={styles.actionDesc}>Remove from room temporarily</Text>
          </View>
          <ChevronRight size={16} color={Colors.textMuted} />
        </TouchableOpacity>
      )}

      {isHost && (
        <>
          <TouchableOpacity style={styles.actionRow} onPress={handleBlacklist} activeOpacity={0.7}>
            <View style={[styles.actionIconWrap, { backgroundColor: isTargetBlacklisted ? 'rgba(52,199,89,0.15)' : 'rgba(255,45,85,0.15)' }]}>
              <Ban size={18} color={isTargetBlacklisted ? '#34C759' : '#FF2D55'} />
            </View>
            <View style={styles.actionMeta}>
              <Text style={styles.actionTitle}>
                {isTargetBlacklisted ? 'Remove from Blacklist' : 'Blacklist User'}
              </Text>
              <Text style={styles.actionDesc}>
                {isTargetBlacklisted ? 'Allow user to enter again' : 'Permanently ban from room'}
              </Text>
            </View>
            <ChevronRight size={16} color={Colors.textMuted} />
          </TouchableOpacity>

          <Text style={styles.sectionTitle}>Role Management</Text>

          <TouchableOpacity style={styles.actionRow} onPress={handleMakeAdmin} activeOpacity={0.7}>
            <View style={[styles.actionIconWrap, { backgroundColor: isTargetAdmin ? 'rgba(255,59,48,0.15)' : 'rgba(90,200,250,0.15)' }]}>
              {isTargetAdmin ? <ShieldOff size={18} color="#FF3B30" /> : <Shield size={18} color="#5AC8FA" />}
            </View>
            <View style={styles.actionMeta}>
              <Text style={styles.actionTitle}>
                {isTargetAdmin ? 'Remove Admin' : 'Make Admin'}
              </Text>
              <Text style={styles.actionDesc}>
                {isTargetAdmin ? 'Remove admin privileges' : 'Can mute & kick non-VIP users'}
              </Text>
            </View>
            <ChevronRight size={16} color={Colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionRow} onPress={handleMakeHost} activeOpacity={0.7}>
            <View style={[styles.actionIconWrap, { backgroundColor: 'rgba(255,215,0,0.15)' }]}>
              <Crown size={18} color="#FFD700" />
            </View>
            <View style={styles.actionMeta}>
              <Text style={styles.actionTitle}>Transfer Host</Text>
              <Text style={styles.actionDesc}>Give host role to this user</Text>
            </View>
            <ChevronRight size={16} color={Colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionRow}
            onPress={() => setPanelView('agent_tools')}
            activeOpacity={0.7}
            testID="open-agent-tools"
          >
            <View style={[styles.actionIconWrap, { backgroundColor: 'rgba(88,86,214,0.22)' }]}>
              <Users size={18} color="#A9A3FF" />
            </View>
            <View style={styles.actionMeta}>
              <Text style={styles.actionTitle}>Agent Activation Tools</Text>
              <Text style={styles.actionDesc}>Verify ID and activate Coins, VIP, Frame, Entry</Text>
            </View>
            <ChevronRight size={16} color={Colors.textMuted} />
          </TouchableOpacity>
        </>
      )}

      {isHost && blacklistedUsers.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Blacklisted Users ({blacklistedUsers.length})</Text>
          {blacklistedUsers.map(bl => (
            <View key={bl.userId} style={styles.blacklistItem}>
              <Image source={{ uri: bl.userAvatar }} style={styles.blacklistAvatar} />
              <Text style={styles.blacklistName} numberOfLines={1}>{bl.userName}</Text>
              <TouchableOpacity
                style={styles.unblacklistBtn}
                onPress={() => {
                  onRemoveBlacklist(bl.userId);
                  console.log(`Removed ${bl.userName} from blacklist`);
                }}
              >
                <Text style={styles.unblacklistText}>Remove</Text>
              </TouchableOpacity>
            </View>
          ))}
        </>
      )}

      {isHost && admins.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Current Admins ({admins.length})</Text>
          {admins.map(admin => (
            <View key={admin.userId} style={styles.blacklistItem}>
              <Image source={{ uri: admin.userAvatar }} style={styles.blacklistAvatar} />
              <Text style={styles.blacklistName} numberOfLines={1}>{admin.userName}</Text>
              <TouchableOpacity
                style={styles.removeAdminBtn}
                onPress={() => {
                  onRemoveAdmin(admin.userId);
                  console.log(`Removed admin: ${admin.userName}`);
                }}
              >
                <Text style={styles.removeAdminText}>Remove</Text>
              </TouchableOpacity>
            </View>
          ))}
        </>
      )}

      <View style={{ height: 30 }} />
    </ScrollView>
  );

  const renderAgentTools = () => (
    <View style={styles.agentSection}>
      <TouchableOpacity style={styles.backRow} onPress={() => setPanelView('actions')} testID="agent-tools-back">
        <ChevronRight size={16} color={Colors.textMuted} style={{ transform: [{ rotate: '180deg' }] }} />
        <Text style={styles.backText}>Back</Text>
      </TouchableOpacity>

      <View style={styles.agentHeader}>
        <Users size={20} color="#A9A3FF" />
        <Text style={styles.agentTitle}>Agent Activation</Text>
      </View>

      <Text style={styles.agentHint}>Verify a user by ID, then activate Coins, VIP, Frame, and Entry perks.</Text>

      <Text style={styles.agentLabel}>User ID</Text>
      <View style={styles.verifyRow}>
        <TextInput
          style={styles.idInput}
          value={verifyIdInput}
          onChangeText={setVerifyIdInput}
          placeholder="Enter user ID"
          placeholderTextColor={Colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          testID="agent-user-id-input"
        />
        <TouchableOpacity style={styles.verifyBtn} onPress={handleVerifyUserId} testID="agent-verify-id-btn">
          <Text style={styles.verifyBtnText}>Verify</Text>
        </TouchableOpacity>
      </View>

      {verifiedUser && (
        <View style={styles.verifiedCard} testID="agent-verified-user-card">
          <Image source={{ uri: verifiedUser.avatar }} style={styles.verifiedAvatar} />
          <View style={styles.verifiedInfo}>
            <Text style={styles.verifiedName}>{verifiedUser.name}</Text>
            <Text style={styles.verifiedId}>ID: {verifiedUser.id}</Text>
          </View>
          <CheckCircle2 size={16} color="#34C759" />
        </View>
      )}

      <Text style={styles.agentLabel}>Coins Amount</Text>
      <TextInput
        style={styles.coinsInput}
        value={coinsInput}
        onChangeText={setCoinsInput}
        keyboardType="numeric"
        placeholder="0"
        placeholderTextColor={Colors.textMuted}
        testID="agent-coins-input"
      />

      <Text style={styles.agentLabel}>Activate Options</Text>
      <TouchableOpacity
        style={[styles.toggleRow, enableVip && styles.toggleRowActive]}
        onPress={() => setEnableVip(prev => !prev)}
        activeOpacity={0.7}
        testID="agent-toggle-vip"
      >
        <View style={[styles.toggleIconWrap, { backgroundColor: 'rgba(255,215,0,0.2)' }]}>
          <Crown size={16} color="#FFD700" />
        </View>
        <Text style={styles.toggleText}>VIP</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.toggleRow, enableFrame && styles.toggleRowActive]}
        onPress={() => setEnableFrame(prev => !prev)}
        activeOpacity={0.7}
        testID="agent-toggle-frame"
      >
        <View style={[styles.toggleIconWrap, { backgroundColor: 'rgba(90,200,250,0.2)' }]}>
          <Frame size={16} color="#5AC8FA" />
        </View>
        <Text style={styles.toggleText}>Frame</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.toggleRow, enableEntryEffect && styles.toggleRowActive]}
        onPress={() => setEnableEntryEffect(prev => !prev)}
        activeOpacity={0.7}
        testID="agent-toggle-entry"
      >
        <View style={[styles.toggleIconWrap, { backgroundColor: 'rgba(255,149,0,0.2)' }]}>
          <Coins size={16} color="#FF9500" />
        </View>
        <Text style={styles.toggleText}>Entry Effect</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.applyBtn} onPress={handleConfirmAgentActivation} testID="agent-apply-activation-btn">
        <Text style={styles.applyBtnText}>Activate to User</Text>
      </TouchableOpacity>
    </View>
  );

  const renderMuteDuration = () => (
    <View style={styles.muteSection}>
      <TouchableOpacity style={styles.backRow} onPress={() => setPanelView('actions')}>
        <ChevronRight size={16} color={Colors.textMuted} style={{ transform: [{ rotate: '180deg' }] }} />
        <Text style={styles.backText}>Back</Text>
      </TouchableOpacity>

      <View style={styles.muteHeader}>
        <MicOff size={20} color="#FF3B30" />
        <Text style={styles.muteTitle}>Mute {targetUser.name}</Text>
      </View>

      {isTargetVip && (
        <View style={styles.vipMuteNote}>
          <Star size={12} color="#FFD700" />
          <Text style={styles.vipMuteNoteText}>VIP {targetUser.vipLevel} user</Text>
        </View>
      )}

      <Text style={styles.muteDurationLabel}>Select Duration</Text>

      <View style={styles.muteGrid}>
        {MUTE_PRESETS.map((preset, idx) => (
          <TouchableOpacity
            key={idx}
            style={styles.mutePresetBtn}
            onPress={() => handleMuteSelect(preset.duration, preset.unit)}
            activeOpacity={0.7}
          >
            <LinearGradient
              colors={['rgba(255,59,48,0.12)', 'rgba(255,59,48,0.04)']}
              style={styles.mutePresetGrad}
            >
              <Clock size={14} color="#FF3B30" />
              <Text style={styles.mutePresetText}>{preset.label}</Text>
            </LinearGradient>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <TouchableOpacity style={styles.backdrop} onPress={handleClose} activeOpacity={1}>
        <View style={styles.panel} onStartShouldSetResponder={() => true}>
          <LinearGradient
            colors={['#1A1035', '#0F0D1F']}
            style={styles.panelGrad}
          >
            <View style={styles.handle} />

            <View style={styles.panelHeader}>
              <View style={styles.panelTitleRow}>
                <Shield size={18} color="#5AC8FA" />
                <Text style={styles.panelTitle}>Moderation</Text>
                {currentUserRole === 'host' && (
                  <View style={styles.hostBadge}>
                    <Crown size={10} color="#FFD700" />
                    <Text style={styles.hostBadgeText}>Host</Text>
                  </View>
                )}
                {currentUserRole === 'admin' && (
                  <View style={styles.adminBadgeHeader}>
                    <Shield size={10} color="#5AC8FA" />
                    <Text style={styles.adminBadgeHeaderText}>Admin</Text>
                  </View>
                )}
              </View>
              <TouchableOpacity style={styles.closeBtn} onPress={handleClose}>
                <X size={16} color={Colors.textMuted} />
              </TouchableOpacity>
            </View>

            {panelView === 'actions' && renderActions()}
            {panelView === 'mute_duration' && renderMuteDuration()}
            {panelView === 'agent_tools' && renderAgentTools()}
          </LinearGradient>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

export default React.memo(ModerationPanel);

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  panel: {
    maxHeight: '80%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  panelGrad: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 20,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 6,
  },
  panelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderBottomWidth: 0.5,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  panelTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  panelTitle: {
    color: '#FFF',
    fontSize: 17,
    fontWeight: '700' as const,
  },
  hostBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255,215,0,0.15)',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  hostBadgeText: {
    color: '#FFD700',
    fontSize: 10,
    fontWeight: '700' as const,
  },
  adminBadgeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(90,200,250,0.15)',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  adminBadgeHeaderText: {
    color: '#5AC8FA',
    fontSize: 10,
    fontWeight: '700' as const,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionsScroll: {
    paddingHorizontal: 18,
    maxHeight: 480,
  },
  userHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 0.5,
    borderBottomColor: 'rgba(255,255,255,0.06)',
    marginBottom: 4,
  },
  userAvatarWrap: {
    position: 'relative',
  },
  userAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  vipIndicator: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#FFD700',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#1A1035',
  },
  adminIndicator: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#5AC8FA',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#1A1035',
  },
  userInfo: {
    flex: 1,
    gap: 4,
  },
  userName: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700' as const,
  },
  userBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  vipTag: {
    backgroundColor: 'rgba(255,215,0,0.15)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  vipTagText: {
    color: '#FFD700',
    fontSize: 10,
    fontWeight: '700' as const,
  },
  adminTag: {
    backgroundColor: 'rgba(90,200,250,0.15)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  adminTagText: {
    color: '#5AC8FA',
    fontSize: 10,
    fontWeight: '700' as const,
  },
  muteStatusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,59,48,0.1)',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginTop: 8,
    borderWidth: 0.5,
    borderColor: 'rgba(255,59,48,0.2)',
  },
  muteStatusText: {
    color: '#FF3B30',
    fontSize: 12,
    fontWeight: '600' as const,
    flex: 1,
  },
  muteTimeLeft: {
    color: '#FF6B6B',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  vipWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,215,0,0.08)',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginTop: 8,
    borderWidth: 0.5,
    borderColor: 'rgba(255,215,0,0.2)',
  },
  vipWarningText: {
    color: '#FFD700',
    fontSize: 11,
    fontWeight: '500' as const,
    flex: 1,
  },
  sectionTitle: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: '600' as const,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.8,
    marginTop: 16,
    marginBottom: 8,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: 'rgba(255,255,255,0.04)',
  },
  actionDisabled: {
    opacity: 0.4,
  },
  actionIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionMeta: {
    flex: 1,
    gap: 2,
  },
  actionTitle: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600' as const,
  },
  actionDesc: {
    color: Colors.textMuted,
    fontSize: 11,
  },
  blacklistItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: 'rgba(255,255,255,0.04)',
  },
  blacklistAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  blacklistName: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: '600' as const,
    flex: 1,
  },
  unblacklistBtn: {
    backgroundColor: 'rgba(52,199,89,0.15)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  unblacklistText: {
    color: '#34C759',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  removeAdminBtn: {
    backgroundColor: 'rgba(255,59,48,0.15)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  removeAdminText: {
    color: '#FF3B30',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  agentSection: {
    paddingHorizontal: 18,
    paddingBottom: 22,
  },
  agentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  agentTitle: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700' as const,
  },
  agentHint: {
    color: Colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 12,
  },
  agentLabel: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: '600' as const,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.8,
    marginBottom: 8,
    marginTop: 10,
  },
  verifyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  idInput: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(255,255,255,0.04)',
    color: '#FFF',
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '500' as const,
  },
  verifyBtn: {
    height: 42,
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(90,200,250,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(90,200,250,0.35)',
  },
  verifyBtnText: {
    color: '#8DD8FF',
    fontSize: 13,
    fontWeight: '700' as const,
  },
  verifiedCard: {
    marginTop: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(52,199,89,0.3)',
    backgroundColor: 'rgba(52,199,89,0.12)',
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  verifiedAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  verifiedInfo: {
    flex: 1,
    gap: 2,
  },
  verifiedName: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700' as const,
  },
  verifiedId: {
    color: '#A1D8AF',
    fontSize: 11,
    fontWeight: '500' as const,
  },
  coinsInput: {
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(255,255,255,0.04)',
    color: '#FFF',
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '600' as const,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: 'rgba(255,255,255,0.04)',
    padding: 10,
    marginBottom: 8,
  },
  toggleRowActive: {
    borderColor: 'rgba(169,163,255,0.45)',
    backgroundColor: 'rgba(169,163,255,0.12)',
  },
  toggleIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '600' as const,
  },
  applyBtn: {
    marginTop: 12,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#7C72FF',
  },
  applyBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700' as const,
  },
  muteSection: {
    paddingHorizontal: 18,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 10,
  },
  backText: {
    color: Colors.textMuted,
    fontSize: 13,
    fontWeight: '600' as const,
  },
  muteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 6,
  },
  muteTitle: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700' as const,
  },
  vipMuteNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 12,
  },
  vipMuteNoteText: {
    color: '#FFD700',
    fontSize: 11,
    fontWeight: '600' as const,
  },
  muteDurationLabel: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: '600' as const,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.8,
    marginBottom: 10,
    marginTop: 6,
  },
  muteGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: 20,
  },
  mutePresetBtn: {
    width: (width - 36 - 24) / 3,
    borderRadius: 12,
    overflow: 'hidden',
  },
  mutePresetGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 0.5,
    borderColor: 'rgba(255,59,48,0.15)',
  },
  mutePresetText: {
    color: '#FF6B6B',
    fontSize: 13,
    fontWeight: '700' as const,
  },
});
