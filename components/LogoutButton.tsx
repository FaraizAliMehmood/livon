import React, { useCallback } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { CommonActions, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LogOut } from 'lucide-react-native';
import { useAuth } from '../providers/AuthProvider';
import type { RootStackParamList } from '../types/navigation';

type LogoutNavigation = NativeStackNavigationProp<RootStackParamList>;

function LogoutButton() {
  const navigation = useNavigation<LogoutNavigation>();
  const { logout } = useAuth();

  const handleLogout = useCallback(() => {
    Alert.alert('Log Out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          navigation.dispatch(
            CommonActions.reset({
              index: 0,
              routes: [{ name: 'Login' }],
            }),
          );
        },
      },
    ]);
  }, [logout, navigation]);

  return (
    <TouchableOpacity
      style={styles.logoutBtn}
      onPress={handleLogout}
      activeOpacity={0.7}
    >
      <LogOut size={20} color="#FF3B30" />
      <Text style={styles.logoutText}>Log Out</Text>
    </TouchableOpacity>
  );
}

export default React.memo(LogoutButton);

const styles = StyleSheet.create({
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: 'rgba(255,59,48,0.1)',
    borderRadius: 14,
    paddingVertical: 15,
    marginTop: 16,
    borderWidth: 0.5,
    borderColor: 'rgba(255,59,48,0.2)',
  },
  logoutText: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: '#FF3B30',
  },
});
