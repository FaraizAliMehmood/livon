import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  StatusBar, Switch, TextInput, Alert, Platform, Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import {
  ArrowLeft, Lock, ShieldCheck, Server, Database, DollarSign,
  TrendingUp, Users, Globe, Key, Eye, EyeOff, Copy, Trash2,
  AlertTriangle, RefreshCw, Settings, BarChart3,
  Cpu, HardDrive, Wifi, Clock, Activity, Zap, Crown,
  Ban, UserCheck, Shield, Fingerprint, Terminal,
} from 'lucide-react-native';
import Colors from '../constants/colors';
import { useAdminSettings } from '../providers/AdminSettingsProvider';
import type { RootStackParamList } from '../types/navigation';

type OwnerPanelNavigation = NativeStackNavigationProp<RootStackParamList, 'OwnerPanel'>;

const { width } = Dimensions.get('window');

const OWNER_SECRET = 'rork';

type OwnerSection =
  | 'dashboard'
  | 'revenue'
  | 'server'
  | 'secrets'
  | 'roles'
  | 'database'
  | 'security'
  | 'maintenance';

const OWNER_SECTIONS: { id: OwnerSection; label: string; icon: React.ElementType; color: string; desc: string }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: BarChart3, color: '#0A84FF', desc: 'Owner overview' },
  { id: 'revenue', label: 'Revenue', icon: DollarSign, color: '#34C759', desc: 'Financials & profit' },
  { id: 'server', label: 'Server', icon: Server, color: '#FF9500', desc: 'Backend & infra' },
  { id: 'secrets', label: 'Secrets', icon: Key, color: '#FF2D55', desc: 'API keys & tokens' },
  { id: 'roles', label: 'Roles', icon: UserCheck, color: '#A594FF', desc: 'Admin assignments' },
  { id: 'database', label: 'Database', icon: Database, color: '#00D4FF', desc: 'Storage & data' },
  { id: 'security', label: 'Security', icon: Fingerprint, color: '#FFD700', desc: 'Auth & policies' },
  { id: 'maintenance', label: 'Maintenance', icon: Settings, color: '#FF6B8A', desc: 'App maintenance' },
];

interface SecretEntry {
  id: string;
  label: string;
  value: string;
  masked: boolean;
  category: string;
}

interface AdminRole {
  id: string;
  name: string;
  role: 'owner' | 'super_admin' | 'admin' | 'moderator';
  avatar: string;
  lastActive: string;
  permissions: string[];
}

export default function OwnerPanelScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<OwnerPanelNavigation>();
  const [authenticated, setAuthenticated] = useState<boolean>(false);
  const [passphrase, setPassphrase] = useState<string>('');
  const [passError, setPassError] = useState<boolean>(false);
  const [activeSection, setActiveSection] = useState<OwnerSection>('dashboard');
  const { settings: _adminSettings } = useAdminSettings();

  const [showSecretValues, setShowSecretValues] = useState<Record<string, boolean>>({});
  const [maintenanceMode, setMaintenanceMode] = useState<boolean>(false);
  const [forceUpdate, setForceUpdate] = useState<boolean>(false);
  const [rateLimiting, setRateLimiting] = useState<boolean>(true);
  const [ipBlocking, setIpBlocking] = useState<boolean>(true);
  const [twoFactor, setTwoFactor] = useState<boolean>(true);
  const [auditLog, setAuditLog] = useState<boolean>(true);
  const [autoBackup, setAutoBackup] = useState<boolean>(true);
  const [debugMode, setDebugMode] = useState<boolean>(false);

  const [secrets] = useState<SecretEntry[]>([
    { id: '1', label: 'ZegoCloud App ID', value: '••••••••••', masked: true, category: 'Streaming' },
    { id: '2', label: 'ZegoCloud App Sign', value: '••••••••••••••••••', masked: true, category: 'Streaming' },
    { id: '3', label: 'Payment Gateway Key', value: '••••••••••', masked: true, category: 'Payment' },
    { id: '4', label: 'Payment Gateway Secret', value: '••••••••••••••', masked: true, category: 'Payment' },
    { id: '5', label: 'Firebase Config', value: '••••••••••', masked: true, category: 'Push' },
    { id: '6', label: 'CDN Access Key', value: '••••••••••', masked: true, category: 'Storage' },
    { id: '7', label: 'Analytics Token', value: '••••••••••', masked: true, category: 'Analytics' },
    { id: '8', label: 'Moderation AI Key', value: '••••••••••', masked: true, category: 'AI' },
  ]);

  const [adminRoles] = useState<AdminRole[]>([
    { id: '1', name: 'App Owner', role: 'owner', avatar: '👑', lastActive: 'Now', permissions: ['all'] },
    { id: '2', name: 'Head Admin', role: 'super_admin', avatar: '🛡️', lastActive: '2h ago', permissions: ['users', 'streams', 'gifts', 'wallet', 'moderation'] },
    { id: '3', name: 'Content Mod', role: 'moderator', avatar: '🔍', lastActive: '15m ago', permissions: ['moderation', 'streams'] },
    { id: '4', name: 'Finance Admin', role: 'admin', avatar: '💰', lastActive: '1h ago', permissions: ['wallet', 'exchange', 'revenue'] },
  ]);

  const handleAuth = useCallback(() => {
    if (passphrase.toLowerCase().trim() === OWNER_SECRET) {
      setAuthenticated(true);
      setPassError(false);
      console.log('[OwnerPanel] Authenticated successfully');
    } else {
      setPassError(true);
      console.log('[OwnerPanel] Authentication failed');
    }
  }, [passphrase]);

  const toggleSecretVisibility = useCallback((id: string) => {
    setShowSecretValues(prev => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const copyToClipboard = useCallback((_text: string) => {
    Alert.alert('Copied', 'Value copied to clipboard.');
    console.log('[OwnerPanel] Copied secret to clipboard');
  }, []);

  const getRoleBadge = useCallback((role: AdminRole['role']) => {
    const map: Record<AdminRole['role'], { bg: string; color: string; label: string }> = {
      owner: { bg: '#FFD70025', color: '#FFD700', label: 'OWNER' },
      super_admin: { bg: '#FF2D5525', color: '#FF2D55', label: 'SUPER ADMIN' },
      admin: { bg: '#0A84FF25', color: '#0A84FF', label: 'ADMIN' },
      moderator: { bg: '#34C75925', color: '#34C759', label: 'MOD' },
    };
    return map[role];
  }, []);

  if (!authenticated) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" />
        <LinearGradient colors={['#0A0618', '#0D0820', '#0B0B1A']} style={styles.authContainer}>
          <View style={styles.authCard}>
            <View style={styles.authIconWrap}>
              <LinearGradient colors={['#FFD700', '#FF9500']} style={styles.authIconGrad}>
                <Lock size={32} color="#FFF" />
              </LinearGradient>
            </View>
            <Text style={styles.authTitle}>Owner Access Only</Text>
            <Text style={styles.authSubtitle}>Enter passphrase to continue</Text>

            <View style={[styles.authInputWrap, passError && styles.authInputError]}>
              <Key size={18} color={passError ? '#FF3B30' : Colors.textMuted} />
              <TextInput
                style={styles.authInput}
                placeholder="Enter passphrase..."
                placeholderTextColor={Colors.textMuted}
                secureTextEntry
                value={passphrase}
                onChangeText={(t) => { setPassphrase(t); setPassError(false); }}
                onSubmitEditing={handleAuth}
                autoFocus
              />
            </View>
            {passError && (
              <View style={styles.authErrorRow}>
                <AlertTriangle size={14} color="#FF3B30" />
                <Text style={styles.authErrorText}>Invalid passphrase. Access denied.</Text>
              </View>
            )}

            <TouchableOpacity style={styles.authBtn} onPress={handleAuth} activeOpacity={0.8}>
              <LinearGradient colors={['#FFD700', '#FF9500']} style={styles.authBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <ShieldCheck size={18} color="#FFF" />
                <Text style={styles.authBtnText}>Authenticate</Text>
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity style={styles.authBackBtn} onPress={() => navigation.goBack()}>
              <ArrowLeft size={16} color={Colors.textMuted} />
              <Text style={styles.authBackText}>Back to Admin Panel</Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>
      </View>
    );
  }

  const renderDashboard = () => {
    const ownerStats = [
      { label: 'Total Revenue', value: '$284,520', change: '+18.3%', icon: DollarSign, color: '#34C759' },
      { label: 'Net Profit', value: '$142,260', change: '+12.1%', icon: TrendingUp, color: '#FFD700' },
      { label: 'Active Users', value: '148.2K', change: '+8.7%', icon: Users, color: '#0A84FF' },
      { label: 'Server Uptime', value: '99.97%', change: '+0.02%', icon: Activity, color: '#00D4FF' },
      { label: 'API Requests/min', value: '12,482', change: '+22%', icon: Zap, color: '#FF9500' },
      { label: 'DB Storage', value: '84.2 GB', change: '+3.1%', icon: HardDrive, color: '#A594FF' },
      { label: 'CDN Bandwidth', value: '2.4 TB', change: '+15%', icon: Globe, color: '#FF2D55' },
      { label: 'Avg Latency', value: '42ms', change: '-8%', icon: Clock, color: '#30D5C8' },
    ];

    return (
      <View>
        <View style={styles.ownerBanner}>
          <LinearGradient colors={['#FFD70015', '#FF950010']} style={styles.ownerBannerGrad}>
            <Crown size={20} color="#FFD700" />
            <View style={styles.ownerBannerText}>
              <Text style={styles.ownerBannerTitle}>Owner Dashboard</Text>
              <Text style={styles.ownerBannerSub}>Full platform visibility & control</Text>
            </View>
            <View style={styles.ownerBadge}>
              <Text style={styles.ownerBadgeText}>OWNER</Text>
            </View>
          </LinearGradient>
        </View>

        <View style={styles.statsGrid}>
          {ownerStats.map(stat => (
            <View key={stat.label} style={styles.statCard}>
              <View style={[styles.statIconWrap, { backgroundColor: stat.color + '18' }]}>
                <stat.icon size={18} color={stat.color} />
              </View>
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
              <View style={styles.statChangeRow}>
                <TrendingUp size={10} color="#34C759" />
                <Text style={[styles.statChange, { color: '#34C759' }]}>{stat.change}</Text>
              </View>
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Quick Controls</Text>
        <View style={styles.quickControlRow}>
          <TouchableOpacity
            style={[styles.quickControlBtn, maintenanceMode && styles.quickControlBtnActive]}
            onPress={() => {
              setMaintenanceMode(!maintenanceMode);
              Alert.alert(maintenanceMode ? 'Maintenance Off' : 'Maintenance On', maintenanceMode ? 'App is back online.' : 'App is in maintenance mode. Users will see a maintenance screen.');
            }}
          >
            <Settings size={20} color={maintenanceMode ? '#FF9500' : Colors.textMuted} />
            <Text style={[styles.quickControlLabel, maintenanceMode && { color: '#FF9500' }]}>Maintenance Mode</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.quickControlBtn, forceUpdate && styles.quickControlBtnActive]}
            onPress={() => {
              setForceUpdate(!forceUpdate);
              Alert.alert(forceUpdate ? 'Force Update Off' : 'Force Update On', forceUpdate ? 'Users can use any version.' : 'Users must update to continue.');
            }}
          >
            <RefreshCw size={20} color={forceUpdate ? '#FF2D55' : Colors.textMuted} />
            <Text style={[styles.quickControlLabel, forceUpdate && { color: '#FF2D55' }]}>Force Update</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderRevenue = () => {
    const revenueBreakdown = [
      { label: 'Gift Revenue', amount: '$124,800', pct: '43.8%', color: '#FF6B8A' },
      { label: 'VIP Subscriptions', amount: '$68,400', pct: '24.0%', color: '#FFD700' },
      { label: 'Coin Purchases', amount: '$52,320', pct: '18.4%', color: '#0A84FF' },
      { label: 'Sports Betting (House)', amount: '$22,000', pct: '7.7%', color: '#00C853' },
      { label: 'Lottery Revenue', amount: '$9,800', pct: '3.4%', color: '#FF2D78' },
      { label: 'Teen Patti (House)', amount: '$7,200', pct: '2.5%', color: '#C8963E' },
    ];

    const expenses = [
      { label: 'Host Payouts', amount: '$82,400', color: '#FF3B30' },
      { label: 'Server Costs', amount: '$12,800', color: '#FF9500' },
      { label: 'CDN & Storage', amount: '$8,400', color: '#A594FF' },
      { label: 'Payment Processing', amount: '$6,200', color: '#00D4FF' },
      { label: 'ZegoCloud API', amount: '$18,600', color: '#0066FF' },
      { label: 'Moderation AI', amount: '$4,800', color: '#34C759' },
      { label: 'Agent Commissions', amount: '$9,060', color: '#FF9500' },
    ];

    return (
      <View>
        <View style={styles.revenueHeader}>
          <View style={styles.revenueTotalCard}>
            <Text style={styles.revenueTotalLabel}>Total Revenue (30d)</Text>
            <Text style={styles.revenueTotalValue}>$284,520</Text>
            <View style={styles.revenueTotalChange}>
              <TrendingUp size={14} color="#34C759" />
              <Text style={styles.revenueTotalChangeText}>+18.3% vs last month</Text>
            </View>
          </View>
          <View style={styles.profitCard}>
            <Text style={styles.profitLabel}>Net Profit</Text>
            <Text style={styles.profitValue}>$142,260</Text>
            <Text style={styles.profitMargin}>49.9% margin</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Revenue Breakdown</Text>
        {revenueBreakdown.map(item => (
          <View key={item.label} style={styles.revenueRow}>
            <View style={[styles.revenueDot, { backgroundColor: item.color }]} />
            <Text style={styles.revenueLabel}>{item.label}</Text>
            <Text style={styles.revenuePct}>{item.pct}</Text>
            <Text style={styles.revenueAmount}>{item.amount}</Text>
          </View>
        ))}

        <Text style={styles.sectionTitle}>Expenses</Text>
        {expenses.map(item => (
          <View key={item.label} style={styles.revenueRow}>
            <View style={[styles.revenueDot, { backgroundColor: item.color }]} />
            <Text style={styles.revenueLabel}>{item.label}</Text>
            <Text style={[styles.revenueAmount, { color: '#FF3B30' }]}>-{item.amount}</Text>
          </View>
        ))}
      </View>
    );
  };

  const renderServer = () => {
    const serverMetrics = [
      { label: 'CPU Usage', value: '34%', icon: Cpu, color: '#34C759', status: 'healthy' },
      { label: 'Memory', value: '62%', icon: HardDrive, color: '#FF9500', status: 'warning' },
      { label: 'Disk I/O', value: '18%', icon: Database, color: '#0A84FF', status: 'healthy' },
      { label: 'Network', value: '2.1 Gbps', icon: Wifi, color: '#00D4FF', status: 'healthy' },
      { label: 'Active Connections', value: '8,432', icon: Users, color: '#A594FF', status: 'healthy' },
      { label: 'Request Queue', value: '12', icon: Clock, color: '#FFD700', status: 'healthy' },
    ];

    return (
      <View>
        <View style={styles.serverStatusBar}>
          <View style={styles.serverStatusDot} />
          <Text style={styles.serverStatusText}>All Systems Operational</Text>
          <Text style={styles.serverUptimeText}>Uptime: 99.97%</Text>
        </View>

        <Text style={styles.sectionTitle}>Server Metrics</Text>
        {serverMetrics.map(metric => (
          <View key={metric.label} style={styles.serverMetricRow}>
            <View style={[styles.serverMetricIcon, { backgroundColor: metric.color + '18' }]}>
              <metric.icon size={18} color={metric.color} />
            </View>
            <View style={styles.serverMetricInfo}>
              <Text style={styles.serverMetricLabel}>{metric.label}</Text>
              <View style={styles.serverMetricBar}>
                <View style={[styles.serverMetricBarFill, { width: metric.value.includes('%') ? metric.value : '50%', backgroundColor: metric.color } as any]} />
              </View>
            </View>
            <Text style={[styles.serverMetricValue, { color: metric.color }]}>{metric.value}</Text>
            <View style={[styles.serverStatusBadge, { backgroundColor: metric.status === 'healthy' ? '#34C75920' : '#FF950020' }]}>
              <Text style={[styles.serverStatusBadgeText, { color: metric.status === 'healthy' ? '#34C759' : '#FF9500' }]}>
                {metric.status === 'healthy' ? 'OK' : '!'}
              </Text>
            </View>
          </View>
        ))}

        <Text style={styles.sectionTitle}>Environment</Text>
        <View style={styles.envCard}>
          <View style={styles.envRow}>
            <Text style={styles.envKey}>Region</Text>
            <Text style={styles.envVal}>US-East-1</Text>
          </View>
          <View style={styles.envRow}>
            <Text style={styles.envKey}>Runtime</Text>
            <Text style={styles.envVal}>Node.js 20 LTS</Text>
          </View>
          <View style={styles.envRow}>
            <Text style={styles.envKey}>Framework</Text>
            <Text style={styles.envVal}>Hono + tRPC</Text>
          </View>
          <View style={styles.envRow}>
            <Text style={styles.envKey}>Database</Text>
            <Text style={styles.envVal}>Rork DB (SurrealDB)</Text>
          </View>
          <View style={styles.envRow}>
            <Text style={styles.envKey}>CDN</Text>
            <Text style={styles.envVal}>Cloudflare R2</Text>
          </View>
          <View style={styles.envRow}>
            <Text style={styles.envKey}>Streaming</Text>
            <Text style={styles.envVal}>ZegoCloud SDK</Text>
          </View>
        </View>
      </View>
    );
  };

  const renderSecrets = () => (
    <View>
      <View style={styles.secretsWarning}>
        <AlertTriangle size={18} color="#FF9500" />
        <Text style={styles.secretsWarningText}>
          These are sensitive credentials. Never share or expose them publicly.
        </Text>
      </View>

      {['Streaming', 'Payment', 'Push', 'Storage', 'Analytics', 'AI'].map(category => {
        const categorySecrets = secrets.filter(s => s.category === category);
        if (categorySecrets.length === 0) return null;
        return (
          <View key={category}>
            <Text style={styles.secretCategoryTitle}>{category}</Text>
            {categorySecrets.map(secret => (
              <View key={secret.id} style={styles.secretRow}>
                <View style={styles.secretInfo}>
                  <Text style={styles.secretLabel}>{secret.label}</Text>
                  <Text style={styles.secretValue}>
                    {showSecretValues[secret.id] ? 'sk_live_abc123xyz789...' : secret.value}
                  </Text>
                </View>
                <View style={styles.secretActions}>
                  <TouchableOpacity
                    style={styles.secretActionBtn}
                    onPress={() => toggleSecretVisibility(secret.id)}
                  >
                    {showSecretValues[secret.id] ? (
                      <EyeOff size={16} color={Colors.textMuted} />
                    ) : (
                      <Eye size={16} color={Colors.textMuted} />
                    )}
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.secretActionBtn}
                    onPress={() => copyToClipboard(secret.value)}
                  >
                    <Copy size={16} color={Colors.textMuted} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        );
      })}

      <TouchableOpacity style={styles.addSecretBtn}>
        <Text style={styles.addSecretBtnText}>+ Add New Secret</Text>
      </TouchableOpacity>
    </View>
  );

  const renderRoles = () => (
    <View>
      {adminRoles.map(role => {
        const badge = getRoleBadge(role.role);
        return (
          <View key={role.id} style={styles.roleCard}>
            <View style={styles.roleHeader}>
              <Text style={styles.roleAvatar}>{role.avatar}</Text>
              <View style={styles.roleInfo}>
                <Text style={styles.roleName}>{role.name}</Text>
                <Text style={styles.roleLastActive}>Last active: {role.lastActive}</Text>
              </View>
              <View style={[styles.roleBadge, { backgroundColor: badge.bg }]}>
                <Text style={[styles.roleBadgeText, { color: badge.color }]}>{badge.label}</Text>
              </View>
            </View>
            <View style={styles.rolePermissions}>
              {role.permissions.map(perm => (
                <View key={perm} style={styles.rolePermTag}>
                  <Text style={styles.rolePermText}>{perm}</Text>
                </View>
              ))}
            </View>
            {role.role !== 'owner' && (
              <View style={styles.roleActions}>
                <TouchableOpacity style={styles.roleActionBtn} onPress={() => Alert.alert('Edit', `Edit ${role.name}'s permissions`)}>
                  <Text style={styles.roleActionText}>Edit Permissions</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.roleActionBtn, styles.roleActionDanger]} onPress={() => Alert.alert('Remove', `Remove ${role.name}?`)}>
                  <Ban size={14} color="#FF3B30" />
                  <Text style={[styles.roleActionText, { color: '#FF3B30' }]}>Remove</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        );
      })}

      <TouchableOpacity style={styles.addRoleBtn}>
        <Text style={styles.addRoleBtnText}>+ Assign New Admin</Text>
      </TouchableOpacity>
    </View>
  );

  const renderDatabase = () => (
    <View>
      <View style={styles.dbOverview}>
        <View style={styles.dbStatCard}>
          <Database size={22} color="#00D4FF" />
          <Text style={styles.dbStatValue}>84.2 GB</Text>
          <Text style={styles.dbStatLabel}>Total Storage</Text>
        </View>
        <View style={styles.dbStatCard}>
          <HardDrive size={22} color="#A594FF" />
          <Text style={styles.dbStatValue}>2.4M</Text>
          <Text style={styles.dbStatLabel}>Total Records</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Collections</Text>
      {[
        { name: 'users', records: '148,200', size: '22.4 GB', color: '#34C759' },
        { name: 'streams', records: '892,000', size: '18.6 GB', color: '#FF2D55' },
        { name: 'messages', records: '1,240,000', size: '28.1 GB', color: '#0A84FF' },
        { name: 'gifts', records: '45,800', size: '2.8 GB', color: '#FF6B8A' },
        { name: 'transactions', records: '324,000', size: '8.2 GB', color: '#FFD700' },
        { name: 'bets', records: '89,200', size: '4.1 GB', color: '#00C853' },
      ].map(col => (
        <View key={col.name} style={styles.dbCollRow}>
          <View style={[styles.dbCollDot, { backgroundColor: col.color }]} />
          <Text style={styles.dbCollName}>{col.name}</Text>
          <Text style={styles.dbCollRecords}>{col.records} records</Text>
          <Text style={[styles.dbCollSize, { color: col.color }]}>{col.size}</Text>
        </View>
      ))}

      <View style={styles.dbActionsRow}>
        <TouchableOpacity style={styles.dbActionBtn} onPress={() => Alert.alert('Backup', 'Database backup started.')}>
          <RefreshCw size={16} color="#0A84FF" />
          <Text style={[styles.dbActionText, { color: '#0A84FF' }]}>Backup Now</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.dbActionBtn, styles.dbActionDanger]} onPress={() => Alert.alert('Warning', 'This will clear all cached data. Are you sure?')}>
          <Trash2 size={16} color="#FF3B30" />
          <Text style={[styles.dbActionText, { color: '#FF3B30' }]}>Clear Cache</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderSecurity = () => (
    <View>
      <View style={styles.securityToggle}>
        <View style={styles.securityToggleLeft}>
          <View style={[styles.securityIcon, { backgroundColor: '#34C75918' }]}>
            <Shield size={18} color="#34C759" />
          </View>
          <View>
            <Text style={styles.securityLabel}>Rate Limiting</Text>
            <Text style={styles.securityDesc}>Limit API requests per IP</Text>
          </View>
        </View>
        <Switch value={rateLimiting} onValueChange={setRateLimiting} trackColor={{ false: '#3A3A4C', true: '#34C75960' }} thumbColor={rateLimiting ? '#34C759' : '#8E8E93'} />
      </View>

      <View style={styles.securityToggle}>
        <View style={styles.securityToggleLeft}>
          <View style={[styles.securityIcon, { backgroundColor: '#FF2D5518' }]}>
            <Ban size={18} color="#FF2D55" />
          </View>
          <View>
            <Text style={styles.securityLabel}>IP Blocking</Text>
            <Text style={styles.securityDesc}>Block suspicious IPs</Text>
          </View>
        </View>
        <Switch value={ipBlocking} onValueChange={setIpBlocking} trackColor={{ false: '#3A3A4C', true: '#FF2D5560' }} thumbColor={ipBlocking ? '#FF2D55' : '#8E8E93'} />
      </View>

      <View style={styles.securityToggle}>
        <View style={styles.securityToggleLeft}>
          <View style={[styles.securityIcon, { backgroundColor: '#FFD70018' }]}>
            <Fingerprint size={18} color="#FFD700" />
          </View>
          <View>
            <Text style={styles.securityLabel}>Two-Factor Auth (Admin)</Text>
            <Text style={styles.securityDesc}>Require 2FA for admin access</Text>
          </View>
        </View>
        <Switch value={twoFactor} onValueChange={setTwoFactor} trackColor={{ false: '#3A3A4C', true: '#FFD70060' }} thumbColor={twoFactor ? '#FFD700' : '#8E8E93'} />
      </View>

      <View style={styles.securityToggle}>
        <View style={styles.securityToggleLeft}>
          <View style={[styles.securityIcon, { backgroundColor: '#0A84FF18' }]}>
            <Terminal size={18} color="#0A84FF" />
          </View>
          <View>
            <Text style={styles.securityLabel}>Audit Logging</Text>
            <Text style={styles.securityDesc}>Log all admin actions</Text>
          </View>
        </View>
        <Switch value={auditLog} onValueChange={setAuditLog} trackColor={{ false: '#3A3A4C', true: '#0A84FF60' }} thumbColor={auditLog ? '#0A84FF' : '#8E8E93'} />
      </View>
    </View>
  );

  const renderMaintenance = () => (
    <View>
      <View style={styles.maintToggle}>
        <View style={styles.maintToggleLeft}>
          <Settings size={20} color={maintenanceMode ? '#FF9500' : Colors.textMuted} />
          <View>
            <Text style={styles.maintLabel}>Maintenance Mode</Text>
            <Text style={styles.maintDesc}>Show maintenance screen to all users</Text>
          </View>
        </View>
        <Switch value={maintenanceMode} onValueChange={(val) => { setMaintenanceMode(val); Alert.alert(val ? 'Enabled' : 'Disabled', val ? 'App is now in maintenance mode.' : 'App is back online.'); }} trackColor={{ false: '#3A3A4C', true: '#FF950060' }} thumbColor={maintenanceMode ? '#FF9500' : '#8E8E93'} />
      </View>

      <View style={styles.maintToggle}>
        <View style={styles.maintToggleLeft}>
          <RefreshCw size={20} color={forceUpdate ? '#FF2D55' : Colors.textMuted} />
          <View>
            <Text style={styles.maintLabel}>Force Update</Text>
            <Text style={styles.maintDesc}>Require users to update the app</Text>
          </View>
        </View>
        <Switch value={forceUpdate} onValueChange={(val) => { setForceUpdate(val); Alert.alert(val ? 'Enabled' : 'Disabled', val ? 'Users must update now.' : 'No forced update.'); }} trackColor={{ false: '#3A3A4C', true: '#FF2D5560' }} thumbColor={forceUpdate ? '#FF2D55' : '#8E8E93'} />
      </View>

      <View style={styles.maintToggle}>
        <View style={styles.maintToggleLeft}>
          <Database size={20} color={autoBackup ? '#00D4FF' : Colors.textMuted} />
          <View>
            <Text style={styles.maintLabel}>Auto Backup</Text>
            <Text style={styles.maintDesc}>Automatic daily database backups</Text>
          </View>
        </View>
        <Switch value={autoBackup} onValueChange={setAutoBackup} trackColor={{ false: '#3A3A4C', true: '#00D4FF60' }} thumbColor={autoBackup ? '#00D4FF' : '#8E8E93'} />
      </View>

      <View style={styles.maintToggle}>
        <View style={styles.maintToggleLeft}>
          <Terminal size={20} color={debugMode ? '#A594FF' : Colors.textMuted} />
          <View>
            <Text style={styles.maintLabel}>Debug Mode</Text>
            <Text style={styles.maintDesc}>Enable verbose logging and debug info</Text>
          </View>
        </View>
        <Switch value={debugMode} onValueChange={setDebugMode} trackColor={{ false: '#3A3A4C', true: '#A594FF60' }} thumbColor={debugMode ? '#A594FF' : '#8E8E93'} />
      </View>

      <Text style={styles.sectionTitle}>Danger Zone</Text>
      <View style={styles.dangerZone}>
        <TouchableOpacity style={styles.dangerBtn} onPress={() => Alert.alert('Reset', 'This will reset all admin settings to defaults. This cannot be undone.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Reset', style: 'destructive', onPress: () => console.log('[OwnerPanel] Settings reset') }])}>
          <RefreshCw size={16} color="#FF3B30" />
          <Text style={styles.dangerBtnText}>Reset All Settings</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.dangerBtn} onPress={() => Alert.alert('Purge', 'This will purge all cached data. This cannot be undone.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Purge', style: 'destructive', onPress: () => console.log('[OwnerPanel] Cache purged') }])}>
          <Trash2 size={16} color="#FF3B30" />
          <Text style={styles.dangerBtnText}>Purge All Cache</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderContent = () => {
    switch (activeSection) {
      case 'dashboard': return renderDashboard();
      case 'revenue': return renderRevenue();
      case 'server': return renderServer();
      case 'secrets': return renderSecrets();
      case 'roles': return renderRoles();
      case 'database': return renderDatabase();
      case 'security': return renderSecurity();
      case 'maintenance': return renderMaintenance();
      default: return renderDashboard();
    }
  };

  const activeInfo = OWNER_SECTIONS.find(s => s.id === activeSection);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient
        colors={['#0A0618', '#0D0820', '#0B0B1A']}
        style={[styles.header, { paddingTop: insets.top }]}
      >
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} testID="owner-back">
            <ArrowLeft size={22} color={Colors.text} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Crown size={20} color="#FFD700" />
            <Text style={styles.headerTitle}>Owner Panel</Text>
          </View>
          <TouchableOpacity onPress={() => { setAuthenticated(false); setPassphrase(''); }} style={styles.backBtn}>
            <Lock size={18} color="#FF3B30" />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      <View style={styles.navContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.navScroll}>
          {OWNER_SECTIONS.map(section => {
            const isActive = activeSection === section.id;
            return (
              <TouchableOpacity
                key={section.id}
                style={[styles.navItem, isActive && { backgroundColor: section.color + '20', borderColor: section.color }]}
                onPress={() => setActiveSection(section.id)}
                testID={`owner-nav-${section.id}`}
              >
                <section.icon size={16} color={isActive ? section.color : Colors.textMuted} />
                <Text style={[styles.navLabel, isActive && { color: section.color }]}>
                  {section.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.contentInner}
      >
        <View style={styles.sectionHeader}>
          <View style={[styles.sectionIconWrap, { backgroundColor: (activeInfo?.color ?? '#0A84FF') + '18' }]}>
            {activeInfo && <activeInfo.icon size={22} color={activeInfo.color} />}
          </View>
          <View>
            <Text style={styles.sectionName}>{activeInfo?.label}</Text>
            <Text style={styles.sectionDesc}>{activeInfo?.desc}</Text>
          </View>
        </View>

        {renderContent()}

        <View style={{ height: 60 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0B1A',
  },
  blockedContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
    gap: 16,
  },
  blockedTitle: {
    fontSize: 22,
    fontWeight: '800' as const,
    color: '#FF3B30',
  },
  blockedDesc: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center' as const,
  },
  blockedBtn: {
    marginTop: 12,
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: Colors.darkCard,
  },
  blockedBtnText: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  authContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authCard: {
    width: Math.min(width - 48, 400),
    backgroundColor: Colors.darkCard,
    borderRadius: 24,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FFD70030',
  },
  authIconWrap: {
    marginBottom: 24,
  },
  authIconGrad: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authTitle: {
    fontSize: 22,
    fontWeight: '800' as const,
    color: Colors.text,
    marginBottom: 8,
  },
  authSubtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginBottom: 28,
  },
  authInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
    marginBottom: 8,
  },
  authInputError: {
    borderColor: '#FF3B30',
  },
  authInput: {
    flex: 1,
    fontSize: 16,
    color: Colors.text,
    fontWeight: '600' as const,
  },
  authErrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 16,
    alignSelf: 'flex-start',
  },
  authErrorText: {
    fontSize: 13,
    color: '#FF3B30',
    fontWeight: '600' as const,
  },
  authBtn: {
    width: '100%',
    marginTop: 8,
    borderRadius: 14,
    overflow: 'hidden',
  },
  authBtnGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  authBtnText: {
    fontSize: 16,
    fontWeight: '800' as const,
    color: '#FFF',
  },
  authBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 20,
  },
  authBackText: {
    fontSize: 13,
    color: Colors.textMuted,
  },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#FFD70020',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800' as const,
    color: Colors.text,
  },
  navContainer: {
    backgroundColor: Colors.darkCard,
    borderBottomWidth: 1,
    borderBottomColor: '#FFD70015',
  },
  navScroll: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  navLabel: {
    fontSize: 12,
    fontWeight: '700' as const,
    color: Colors.textMuted,
  },
  content: {
    flex: 1,
  },
  contentInner: {
    padding: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
  },
  sectionIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionName: {
    fontSize: 18,
    fontWeight: '800' as const,
    color: Colors.text,
  },
  sectionDesc: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800' as const,
    color: Colors.text,
    marginTop: 24,
    marginBottom: 12,
  },
  ownerBanner: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#FFD70030',
  },
  ownerBannerGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
  },
  ownerBannerText: {
    flex: 1,
  },
  ownerBannerTitle: {
    fontSize: 16,
    fontWeight: '800' as const,
    color: '#FFD700',
  },
  ownerBannerSub: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  ownerBadge: {
    backgroundColor: '#FFD70025',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  ownerBadgeText: {
    fontSize: 11,
    fontWeight: '900' as const,
    color: '#FFD700',
    letterSpacing: 1,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statCard: {
    width: (width - 52) / 4 > 100 ? (width - 52) / 4 : (width - 42) / 2,
    backgroundColor: Colors.darkCard,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  statIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800' as const,
    color: Colors.text,
  },
  statLabel: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 4,
  },
  statChangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  statChange: {
    fontSize: 11,
    fontWeight: '700' as const,
  },
  quickControlRow: {
    flexDirection: 'row',
    gap: 12,
  },
  quickControlBtn: {
    flex: 1,
    backgroundColor: Colors.darkCard,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  quickControlBtnActive: {
    borderColor: '#FF950060',
    backgroundColor: '#FF950010',
  },
  quickControlLabel: {
    fontSize: 12,
    fontWeight: '700' as const,
    color: Colors.textMuted,
    textAlign: 'center' as const,
  },
  revenueHeader: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 8,
  },
  revenueTotalCard: {
    flex: 1,
    backgroundColor: Colors.darkCard,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#34C75930',
  },
  revenueTotalLabel: {
    fontSize: 12,
    color: Colors.textMuted,
    marginBottom: 6,
  },
  revenueTotalValue: {
    fontSize: 28,
    fontWeight: '900' as const,
    color: '#34C759',
  },
  revenueTotalChange: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
  },
  revenueTotalChangeText: {
    fontSize: 12,
    color: '#34C759',
    fontWeight: '600' as const,
  },
  profitCard: {
    flex: 1,
    backgroundColor: Colors.darkCard,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#FFD70030',
  },
  profitLabel: {
    fontSize: 12,
    color: Colors.textMuted,
    marginBottom: 6,
  },
  profitValue: {
    fontSize: 28,
    fontWeight: '900' as const,
    color: '#FFD700',
  },
  profitMargin: {
    fontSize: 12,
    color: '#FFD700',
    fontWeight: '600' as const,
    marginTop: 8,
  },
  revenueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: Colors.darkCard,
    borderRadius: 12,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  revenueDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  revenueLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600' as const,
    color: Colors.text,
  },
  revenuePct: {
    fontSize: 12,
    fontWeight: '700' as const,
    color: Colors.textSecondary,
    marginRight: 8,
  },
  revenueAmount: {
    fontSize: 14,
    fontWeight: '800' as const,
    color: '#34C759',
  },
  serverStatusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#34C75912',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#34C75930',
    marginBottom: 8,
  },
  serverStatusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#34C759',
  },
  serverStatusText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700' as const,
    color: '#34C759',
  },
  serverUptimeText: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '600' as const,
  },
  serverMetricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: Colors.darkCard,
    borderRadius: 12,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  serverMetricIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serverMetricInfo: {
    flex: 1,
    gap: 6,
  },
  serverMetricLabel: {
    fontSize: 13,
    fontWeight: '600' as const,
    color: Colors.text,
  },
  serverMetricBar: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  serverMetricBarFill: {
    height: 4,
    borderRadius: 2,
  },
  serverMetricValue: {
    fontSize: 14,
    fontWeight: '800' as const,
  },
  serverStatusBadge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  serverStatusBadgeText: {
    fontSize: 10,
    fontWeight: '800' as const,
  },
  envCard: {
    backgroundColor: Colors.darkCard,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  envRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 0.5,
    borderBottomColor: Colors.darkBorder,
  },
  envKey: {
    fontSize: 13,
    fontWeight: '600' as const,
    color: Colors.textMuted,
  },
  envVal: {
    fontSize: 13,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  secretsWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FF950012',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FF950030',
    marginBottom: 16,
  },
  secretsWarningText: {
    flex: 1,
    fontSize: 12,
    color: '#FF9500',
    fontWeight: '600' as const,
  },
  secretCategoryTitle: {
    fontSize: 13,
    fontWeight: '800' as const,
    color: Colors.textSecondary,
    textTransform: 'uppercase' as const,
    letterSpacing: 1,
    marginTop: 16,
    marginBottom: 8,
  },
  secretRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.darkCard,
    borderRadius: 12,
    padding: 14,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  secretInfo: {
    flex: 1,
  },
  secretLabel: {
    fontSize: 13,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  secretValue: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 4,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  secretActions: {
    flexDirection: 'row',
    gap: 8,
  },
  secretActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addSecretBtn: {
    marginTop: 16,
    backgroundColor: Colors.darkCard,
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#0A84FF40',
    borderStyle: 'dashed',
  },
  addSecretBtnText: {
    fontSize: 13,
    fontWeight: '700' as const,
    color: '#0A84FF',
  },
  roleCard: {
    backgroundColor: Colors.darkCard,
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  roleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  roleAvatar: {
    fontSize: 28,
  },
  roleInfo: {
    flex: 1,
  },
  roleName: {
    fontSize: 15,
    fontWeight: '800' as const,
    color: Colors.text,
  },
  roleLastActive: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
  },
  roleBadge: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  roleBadgeText: {
    fontSize: 10,
    fontWeight: '900' as const,
    letterSpacing: 0.5,
  },
  rolePermissions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 12,
  },
  rolePermTag: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  rolePermText: {
    fontSize: 11,
    fontWeight: '600' as const,
    color: Colors.textSecondary,
  },
  roleActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 0.5,
    borderTopColor: Colors.darkBorder,
  },
  roleActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  roleActionDanger: {
    backgroundColor: '#FF3B3012',
  },
  roleActionText: {
    fontSize: 12,
    fontWeight: '700' as const,
    color: '#0A84FF',
  },
  addRoleBtn: {
    marginTop: 12,
    backgroundColor: Colors.darkCard,
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#A594FF40',
    borderStyle: 'dashed',
  },
  addRoleBtnText: {
    fontSize: 13,
    fontWeight: '700' as const,
    color: '#A594FF',
  },
  dbOverview: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 8,
  },
  dbStatCard: {
    flex: 1,
    backgroundColor: Colors.darkCard,
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  dbStatValue: {
    fontSize: 24,
    fontWeight: '900' as const,
    color: Colors.text,
  },
  dbStatLabel: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  dbCollRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: Colors.darkCard,
    borderRadius: 12,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  dbCollDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dbCollName: {
    fontSize: 13,
    fontWeight: '700' as const,
    color: Colors.text,
    flex: 1,
  },
  dbCollRecords: {
    fontSize: 11,
    color: Colors.textMuted,
    marginRight: 8,
  },
  dbCollSize: {
    fontSize: 13,
    fontWeight: '800' as const,
  },
  dbActionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  dbActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#0A84FF15',
    borderWidth: 1,
    borderColor: '#0A84FF30',
  },
  dbActionDanger: {
    backgroundColor: '#FF3B3012',
    borderColor: '#FF3B3030',
  },
  dbActionText: {
    fontSize: 13,
    fontWeight: '700' as const,
  },
  securityToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.darkCard,
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  securityToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  securityIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  securityLabel: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  securityDesc: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
  },
  maintToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.darkCard,
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  maintToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  maintLabel: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  maintDesc: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
  },
  dangerZone: {
    backgroundColor: '#FF3B3008',
    borderRadius: 14,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: '#FF3B3030',
  },
  dangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#FF3B3015',
  },
  dangerBtnText: {
    fontSize: 13,
    fontWeight: '700' as const,
    color: '#FF3B30',
  },
});
