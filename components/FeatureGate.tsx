import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import LinearGradient from 'react-native-linear-gradient';
import { ShieldOff, ArrowLeft } from 'lucide-react-native';
import Colors from '../constants/colors';
import { useAdminSettings, FeatureToggles } from '../providers/AdminSettingsProvider';

interface FeatureGateProps {
  featureId: keyof FeatureToggles;
  featureName: string;
  children: React.ReactNode;
}

export default function FeatureGate({ featureId, featureName, children }: FeatureGateProps) {
  const { isFeatureEnabled } = useAdminSettings();
  const navigation = useNavigation();

  if (!isFeatureEnabled(featureId)) {
    return (
      <View style={styles.container}>
        <LinearGradient
          colors={['#0D0820', '#141428', '#0B0B1A']}
          style={styles.gradient}
        >
          <View style={styles.content}>
            <View style={styles.iconWrap}>
              <ShieldOff size={48} color="#FF3B30" />
            </View>
            <Text style={styles.title}>Feature Disabled</Text>
            <Text style={styles.message}>
              {featureName} has been temporarily disabled by the administrator.
            </Text>
            <Text style={styles.subMessage}>
              Please check back later or contact support for more information.
            </Text>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => navigation.goBack()}
              testID="feature-gate-back"
            >
              <ArrowLeft size={18} color="#FFF" />
              <Text style={styles.backBtnText}>Go Back</Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>
      </View>
    );
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark,
  },
  gradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  iconWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(255,59,48,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: '800' as const,
    color: Colors.text,
    marginBottom: 12,
  },
  message: {
    fontSize: 16,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 8,
  },
  subMessage: {
    fontSize: 13,
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 32,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
    gap: 8,
  },
  backBtnText: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '600' as const,
  },
});
