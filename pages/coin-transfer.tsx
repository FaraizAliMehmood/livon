import React, { useState, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  StatusBar, TextInput, Alert, Platform, Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import {
  ArrowLeft, Send, Lock, Search, ShieldCheck, Coins, User as UserIcon,
  CheckCircle, XCircle, History,
} from 'lucide-react-native';
import Colors from '../constants/colors';
import { mockUsers } from '../mocks/data';
import { useCoinTransfer } from '../providers/CoinTransferProvider';
import { useAdminSettings } from '../providers/AdminSettingsProvider';
import { useAuth } from '../providers/AuthProvider';
import type { RootStackParamList } from '../types/navigation';

type CoinTransferNavigation = NativeStackNavigationProp<RootStackParamList, 'CoinTransfer'>;

export default function CoinTransferScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<CoinTransferNavigation>();
  const { user } = useAuth();
  const { verifyAgentPassword, recordOperation, history } = useCoinTransfer();
  const { managedUsers: persistedUsers, setManagedUsers } = useAdminSettings();

  const [agentUserId, setAgentUserId] = useState<string>(user?.id ?? '');
  const [agentPassword, setAgentPassword] = useState<string>('');
  const [verified, setVerified] = useState<boolean>(false);
  const [verifiedAgentName, setVerifiedAgentName] = useState<string>('');

  const [recipientQuery, setRecipientQuery] = useState<string>('');
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [note, setNote] = useState<string>('');

  const allUsers = useMemo(() => {
    const map = new Map(persistedUsers.map(u => [u.id, u]));
    return mockUsers.map(u => {
      const p = map.get(u.id);
      if (p) return p;
      return { ...u, vipLevel: u.vipLevel ?? 0, isBanned: false } as typeof persistedUsers[number];
    });
  }, [persistedUsers]);

  const filteredUsers = useMemo(() => {
    const q = recipientQuery.trim().toLowerCase();
    if (!q) return allUsers.slice(0, 8);
    return allUsers.filter(u =>
      u.name.toLowerCase().includes(q) || u.id.toLowerCase().includes(q)
    ).slice(0, 12);
  }, [allUsers, recipientQuery]);

  const selectedUser = useMemo(() => allUsers.find(u => u.id === selectedUserId) ?? null, [allUsers, selectedUserId]);

  const handleVerify = useCallback(() => {
    if (!agentUserId.trim() || !agentPassword.trim()) {
      Alert.alert('Verify', 'Enter your agent ID and password.');
      return;
    }
    const agent = verifyAgentPassword(agentUserId, agentPassword);
    if (!agent) {
      Alert.alert('Access Denied', 'Invalid agent ID or password. Only verified top-up agents can transfer coins.');
      return;
    }
    setVerified(true);
    setVerifiedAgentName(agent.name);
    console.log('[CoinTransfer] agent verified', agent.id);
  }, [agentUserId, agentPassword, verifyAgentPassword]);

  const handleTransfer = useCallback(() => {
    if (!selectedUser) {
      Alert.alert('Recipient', 'Select a recipient user.');
      return;
    }
    const amt = parseInt(amount, 10);
    if (!amt || amt <= 0) {
      Alert.alert('Amount', 'Enter a valid coin amount.');
      return;
    }

    const target = persistedUsers.find(u => u.id === selectedUser.id);
    if (target) {
      setManagedUsers(prev => prev.map(u => u.id === selectedUser.id ? { ...u, coins: u.coins + amt } : u));
    } else {
      setManagedUsers(prev => [...prev, { ...selectedUser, coins: selectedUser.coins + amt } as typeof prev[number]]);
    }

    recordOperation({
      type: 'transfer',
      agentId: undefined,
      agentName: verifiedAgentName,
      fromUserId: agentUserId.trim(),
      fromUserName: verifiedAgentName,
      toUserId: selectedUser.id,
      toUserName: selectedUser.name,
      amount: amt,
      note: note.trim() || undefined,
    });

    Alert.alert('Success', `${amt.toLocaleString()} coins sent to ${selectedUser.name}.`);
    setAmount('');
    setNote('');
    setSelectedUserId('');
    setRecipientQuery('');
  }, [selectedUser, amount, note, agentUserId, verifiedAgentName, persistedUsers, setManagedUsers, recordOperation]);

  const myRecent = useMemo(() => {
    return history
      .filter(h => h.fromUserId === agentUserId.trim())
      .slice(0, 6);
  }, [history, agentUserId]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      <LinearGradient
        colors={['#10133B', '#0D0D2B', '#0B0B1A']}
        style={[styles.header, { paddingTop: insets.top }]}
      >
        <View style={styles.headerRow}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <ArrowLeft size={22} color="#FFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Sell / Transfer Coins</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.headerSubRow}>
          <ShieldCheck size={14} color={verified ? '#34C759' : '#FF9500'} />
          <Text style={[styles.headerSub, { color: verified ? '#34C759' : '#FF9500' }]}>
            {verified ? `Verified: ${verifiedAgentName}` : 'Top-up agent verification required'}
          </Text>
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {!verified ? (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Lock size={16} color="#FFD700" />
              <Text style={styles.cardTitle}>Agent Verification</Text>
            </View>
            <Text style={styles.cardDesc}>
              Only verified top-up agents can transfer coins. Enter your agent ID and the password generated by the admin.
            </Text>

            <Text style={styles.label}>Agent User ID</Text>
            <TextInput
              style={styles.input}
              value={agentUserId}
              onChangeText={setAgentUserId}
              placeholder="e.g. user_123"
              placeholderTextColor={Colors.textMuted}
              autoCapitalize="none"
              testID="agent-userid-input"
            />

            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              value={agentPassword}
              onChangeText={setAgentPassword}
              placeholder="Agent password"
              placeholderTextColor={Colors.textMuted}
              autoCapitalize="characters"
              secureTextEntry={Platform.OS !== 'web'}
              testID="agent-password-input"
            />

            <TouchableOpacity style={styles.primaryBtn} onPress={handleVerify} testID="agent-verify-btn">
              <LinearGradient colors={['#FFD700', '#FF9500']} style={styles.primaryGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <ShieldCheck size={18} color="#FFF" />
                <Text style={styles.primaryText}>Verify & Continue</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Search size={16} color="#0A84FF" />
                <Text style={styles.cardTitle}>Recipient</Text>
              </View>

              <View style={styles.searchBar}>
                <Search size={16} color={Colors.textMuted} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search user by name or ID"
                  placeholderTextColor={Colors.textMuted}
                  value={recipientQuery}
                  onChangeText={setRecipientQuery}
                  testID="recipient-search"
                />
              </View>

              <View style={{ gap: 8, marginTop: 8 }}>
                {filteredUsers.map(u => {
                  const active = selectedUserId === u.id;
                  return (
                    <TouchableOpacity
                      key={u.id}
                      style={[styles.userRow, active && styles.userRowActive]}
                      onPress={() => setSelectedUserId(u.id)}
                      testID={`pick-user-${u.id}`}
                    >
                      <Image source={{ uri: u.avatar }} style={styles.avatar} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.userName}>{u.name}</Text>
                        <Text style={styles.userMeta}>ID: {u.id} · 💰 {u.coins.toLocaleString()}</Text>
                      </View>
                      {active ? <CheckCircle size={18} color="#34C759" /> : <UserIcon size={16} color={Colors.textMuted} />}
                    </TouchableOpacity>
                  );
                })}
                {filteredUsers.length === 0 && (
                  <Text style={styles.empty}>No users match.</Text>
                )}
              </View>
            </View>

            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Coins size={16} color="#FFD700" />
                <Text style={styles.cardTitle}>Amount</Text>
              </View>

              <Text style={styles.label}>Coins to send</Text>
              <TextInput
                style={styles.input}
                value={amount}
                onChangeText={setAmount}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor={Colors.textMuted}
                testID="amount-input"
              />

              <Text style={styles.label}>Note (optional)</Text>
              <TextInput
                style={styles.input}
                value={note}
                onChangeText={setNote}
                placeholder="Reason / remark"
                placeholderTextColor={Colors.textMuted}
                testID="note-input"
              />

              <TouchableOpacity
                style={[styles.primaryBtn, (!selectedUser || !amount) && styles.btnDisabled]}
                disabled={!selectedUser || !amount}
                onPress={handleTransfer}
                testID="confirm-transfer-btn"
              >
                <LinearGradient colors={['#34C759', '#00B86B']} style={styles.primaryGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                  <Send size={18} color="#FFF" />
                  <Text style={styles.primaryText}>Send Coins</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>

            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <History size={16} color="#A594FF" />
                <Text style={styles.cardTitle}>My Recent Deposits</Text>
              </View>
              {myRecent.length === 0 ? (
                <Text style={styles.empty}>No deposits yet.</Text>
              ) : myRecent.map(r => (
                <View key={r.id} style={styles.histRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.histTo}>To: {r.toUserName} ({r.toUserId})</Text>
                    <Text style={styles.histTime}>{r.dateStr} · {r.timeStr}</Text>
                  </View>
                  <Text style={styles.histAmt}>+{r.amount.toLocaleString()}</Text>
                </View>
              ))}
            </View>

            <TouchableOpacity
              style={styles.logoutBtn}
              onPress={() => {
                setVerified(false);
                setAgentPassword('');
                setVerifiedAgentName('');
              }}
            >
              <XCircle size={14} color="#FF3B30" />
              <Text style={styles.logoutText}>Lock Agent Session</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.dark },
  header: { paddingBottom: 14 },
  headerRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '700' as const, color: Colors.text },
  headerSubRow: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 18, paddingBottom: 8,
  },
  headerSub: { fontSize: 12, fontWeight: '600' as const },
  scroll: { padding: 16, gap: 14, paddingBottom: 60 },
  card: {
    backgroundColor: Colors.darkCard, borderRadius: 18, padding: 16,
    borderWidth: 1, borderColor: Colors.darkBorder, gap: 8,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  cardTitle: { color: Colors.text, fontWeight: '700' as const, fontSize: 15 },
  cardDesc: { color: Colors.textMuted, fontSize: 12, lineHeight: 17, marginBottom: 6 },
  label: { color: Colors.textSecondary, fontSize: 12, fontWeight: '600' as const, marginTop: 6 },
  input: {
    backgroundColor: Colors.darkSurface, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 11, color: Colors.text,
    fontSize: 14, borderWidth: 1, borderColor: Colors.darkBorder,
  },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: Colors.darkSurface, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 9,
    borderWidth: 1, borderColor: Colors.darkBorder, marginTop: 6,
  },
  searchInput: { flex: 1, color: Colors.text, fontSize: 14, padding: 0 },
  userRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: Colors.darkSurface, borderRadius: 12,
    paddingHorizontal: 10, paddingVertical: 8,
    borderWidth: 1, borderColor: Colors.darkBorder,
  },
  userRowActive: { borderColor: '#34C759', backgroundColor: '#34C75910' },
  avatar: { width: 36, height: 36, borderRadius: 18 },
  userName: { color: Colors.text, fontSize: 14, fontWeight: '600' as const },
  userMeta: { color: Colors.textMuted, fontSize: 11, marginTop: 2 },
  empty: { color: Colors.textMuted, fontSize: 12, textAlign: 'center', paddingVertical: 10 },
  primaryBtn: { borderRadius: 14, overflow: 'hidden', marginTop: 12 },
  btnDisabled: { opacity: 0.5 },
  primaryGrad: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 14,
  },
  primaryText: { color: '#FFF', fontWeight: '800' as const, fontSize: 15 },
  histRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 9, borderTopWidth: 0.5, borderTopColor: Colors.darkBorder,
  },
  histTo: { color: Colors.text, fontSize: 13, fontWeight: '600' as const },
  histTime: { color: Colors.textMuted, fontSize: 11, marginTop: 2 },
  histAmt: { color: '#34C759', fontWeight: '800' as const, fontSize: 14 },
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 10,
  },
  logoutText: { color: '#FF3B30', fontSize: 13, fontWeight: '600' as const },
});
